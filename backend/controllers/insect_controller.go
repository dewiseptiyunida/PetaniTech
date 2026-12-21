package controllers

import (
	"bytes"
	"encoding/json"
	"math"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata"

	"backend-petani-tech/config"
	"backend-petani-tech/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// InsectDetectInput menampung payload JSON yang dikirimkan oleh ESP32
type InsectDetectInput struct {
	DeviceID         string  `json:"device_id"`
	Count            int     `json:"count"`
	SensorCount      int     `json:"sensor_count"`
	DurasiHalanganMs float64 `json:"durasi_halangan_ms" binding:"gte=0,lte=60000"`
	BlowerSec        int     `json:"blower_sec"`
}

// DangerAssessment menampung evaluasi tingkat kerawanan dan saran tindakan
type DangerAssessment struct {
	Level          string `json:"level"`          // "AMAN", "WASPADA", "BAHAYA"
	Color          string `json:"color"`          // Hex color: "#4CAF50", "#FF9800", "#F44336"
	Badge          string `json:"badge"`          // Deskripsi singkat
	Recommendation string `json:"recommendation"` // Rekomendasi aksi pengendalian
}

// FastAPIPredictRequest adalah struktur payload fitur yang dikirim ke service Python FastAPI
type FastAPIPredictRequest struct {
	DurasiHalanganMs float64 `json:"durasi_halangan_ms"`
	JedaDeteksiDetik int     `json:"jeda_deteksi_detik"`
	JamDeteksi       int     `json:"jam_deteksi"`
}

// FastAPIPredictResponse adalah struktur balasan hasil prediksi model .pkl dari FastAPI
type FastAPIPredictResponse struct {
	Success           bool   `json:"success"`
	AiPredictionClass int    `json:"ai_prediction_class"`
	AiStatusLabel     string `json:"ai_status_label"`
	InferenceSource   string `json:"inference_source"`
}

// ClassifyInsectWithFastAPI mengirim 3 fitur sensor ke model_hama_padi.pkl via FastAPI
func ClassifyInsectWithFastAPI(durasiHalanganMs float64, jedaDetik int, jamDeteksi int) (int, string) {
	mlURL := os.Getenv("ML_SERVICE_URL")
	if mlURL == "" {
		mlURL = "http://localhost:8000/predict"
	}

	reqBody := FastAPIPredictRequest{
		DurasiHalanganMs: durasiHalanganMs,
		JedaDeteksiDetik: jedaDetik,
		JamDeteksi:       jamDeteksi,
	}

	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return classifyFallback(durasiHalanganMs)
	}

	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Post(mlURL, "application/json", bytes.NewBuffer(jsonBytes))
	if err != nil {
		return classifyFallback(durasiHalanganMs)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return classifyFallback(durasiHalanganMs)
	}

	var result FastAPIPredictResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return classifyFallback(durasiHalanganMs)
	}
	if !result.Success || (result.AiPredictionClass != 0 && result.AiPredictionClass != 1) || result.AiStatusLabel == "" {
		return classifyFallback(durasiHalanganMs)
	}

	return result.AiPredictionClass, result.AiStatusLabel
}

// classifyFallback dipakai otomatis hanya jika server FastAPI sedang mati/unreachable
func classifyFallback(durasiHalanganMs float64) (class int, label string) {
	if durasiHalanganMs <= 144.50 {
		return 0, "Hama Kabur"
	} else if durasiHalanganMs <= 1808.50 {
		return 1, "Mati Tersedot"
	} else {
		return 0, "Gangguan Objek"
	}
}

// AssessFarmDanger mengevaluasi status bahaya sawah berdasarkan jumlah hama mati tersedot (class: 1)
func AssessFarmDanger(validCount int64) DangerAssessment {
	if validCount < 10 {
		return DangerAssessment{
			Level:          "AMAN",
			Color:          "#4CAF50",
			Badge:          "Populasi Rendah",
			Recommendation: "Populasi hama penggerek padi dalam kondisi terkendali (<10 ekor). Pertahankan monitoring berkala, jaga kebersihan corong hisap, dan pastikan umpan feromon tetap optimal.",
		}
	} else if validCount <= 30 {
		return DangerAssessment{
			Level:          "WASPADA",
			Color:          "#FF9800",
			Badge:          "Populasi Meningkat",
			Recommendation: "Peringatan waspada! Terdeteksi 10 - 30 ekor penggerek padi mati tersedot. Pasang perangkap feromon tambahan di titik rawan, lepas agens hayati (parasitoid telur Trichogramma sp.), dan inspeksi rumpun padi dari gejala sundep.",
		}
	} else {
		return DangerAssessment{
			Level:          "BAHAYA",
			Color:          "#F44336",
			Badge:          "Ambang Batas Ekonomi Terlampaui",
			Recommendation: "Bahaya serangan intensif penggerek padi (>30 ekor)! Segera terapkan Pengendalian Hama Terpadu (PHT), aplikasi agen biopestisida atau insektisida selektif secara bijak, dan pantau perangkap setiap 6 jam.",
		}
	}
}

// DetectInsect menangani HTTP POST /api/v1/insects/detect dari ESP32
func DetectInsect(c *gin.Context) {
	var input InsectDetectInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error":   "Format input tidak valid: " + err.Error(),
		})
		return
	}

	// Normalisasi parameter default
	deviceID := input.DeviceID
	if deviceID == "" {
		deviceID = "esp32_trap_01"
	}

	blowerSec := input.BlowerSec
	if blowerSec <= 0 {
		blowerSec = 10
	}

	sensorCount := input.Count
	if sensorCount <= 0 {
		sensorCount = input.SensorCount
	}
	if sensorCount <= 0 {
		sensorCount = 1
	}

	// Ambil zona waktu Asia/Jakarta untuk fitur jam_deteksi
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.Local
	}
	now := time.Now().In(loc)
	jamDeteksi := now.Hour()

	// Hitung jeda detik dari deteksi terakhir perangkat yang sama
	jedaDetik := 60
	var latestLog models.InsectDetection
	if err := config.DB.Where("device_id = ?", deviceID).Order("detected_at DESC").First(&latestLog).Error; err == nil {
		diff := int(now.Sub(latestLog.DetectedAt).Seconds())
		if diff >= 0 {
			jedaDetik = diff
		}
	}

	// Jalankan klasifikasi model AI via FastAPI
	aiClass, aiLabel := ClassifyInsectWithFastAPI(input.DurasiHalanganMs, jedaDetik, jamDeteksi)

	detection := models.InsectDetection{
		DeviceID:          deviceID,
		SensorCount:       sensorCount,
		DurasiHalanganMs:  math.Round(input.DurasiHalanganMs*100) / 100,
		BlowerSec:         blowerSec,
		AiPredictionClass: aiClass,
		AiStatusLabel:     aiLabel,
		DetectedAt:        now,
		CreatedAt:         now,
	}

	if err := config.DB.Create(&detection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"error":   "Gagal menyimpan data deteksi: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": "Deteksi serangga berhasil divalidasi dan disimpan",
		"data": gin.H{
			"id":                  detection.ID,
			"device_id":           detection.DeviceID,
			"sensor_count":        detection.SensorCount,
			"durasi_halangan_ms":  detection.DurasiHalanganMs,
			"blower_sec":          detection.BlowerSec,
			"ai_prediction_class": detection.AiPredictionClass,
			"ai_status_label":     detection.AiStatusLabel,
			"detected_at":         detection.DetectedAt,
			"blower_status":       "AKTIF",
			"blower_duration_sec": blowerSec,
		},
	})
}

func scopeInsectQuery(q *gorm.DB, deviceID string, allowedIDs []string, isAdmin bool) *gorm.DB {
	if deviceID != "" {
		return q.Where("device_id = ?", deviceID)
	}
	if !isAdmin {
		return q.Where("device_id IN ?", allowedIDs)
	}
	return q
}

// GetInsectDashboard menangani HTTP GET /api/v1/insects/dashboard
// Mengembalikan ringkasan rekapitulasi harian (reset 24 jam), siklus 30 hari berjalan, status Blower 10s, dan log riwayat
func GetInsectDashboard(c *gin.Context) {
	deviceID := strings.TrimSpace(c.Query("device_id"))
	allowedIDs, isAdmin := resolveUserDeviceIDs(c)

	// Menentukan awal hari ini (00:00:00 WIB / local) untuk rekapitulasi harian yang otomatis ter-reset tiap 1 hari
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.Local
	}
	now := time.Now().In(loc)
	startOfDay := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, loc)

	// ── SIKLUS AKTIF 30 HARI ──────────────────────────────────────────────────
	cycleStartDate := startOfDay.AddDate(0, 0, -29) // 30 hari berjalan (termasuk hari ini)

	if !isAdmin {
		authorized := false
		if deviceID != "" {
			for _, id := range allowedIDs {
				if id == deviceID {
					authorized = true
					break
				}
			}
		} else if len(allowedIDs) > 0 {
			authorized = true
		}

		if !authorized {
			danger := AssessFarmDanger(0)
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data": gin.H{
					"device_id":             deviceID,
					"has_device":            false,
					"devices":               allowedIDs,
					"today_sensor_detected": 0,
					"today_ai_dead":         0,
					"today_escaped":         0,
					"today_anomaly":         0,
					"today_effectiveness":   0.0,
					"start_of_day":          startOfDay,
					"cycle_days":            30,
					"cycle_start_date":      cycleStartDate,
					"cycle_sensor_detected": 0,
					"cycle_ai_dead":         0,
					"cycle_escaped":         0,
					"cycle_anomaly":         0,
					"cycle_effectiveness":   0.0,
					"total_sensor_detected": 0,
					"total_ai_dead":         0,
					"total_escaped":         0,
					"total_anomaly":         0,
					"effectiveness_rate":    0.0,
					"is_blower_active":      false,
					"blower_remaining_sec":  0,
					"blower_standard_sec":   10,
					"danger_level":          danger.Level,
					"danger_color":          danger.Color,
					"danger_badge":          danger.Badge,
					"recommendation":        "Hubungkan ID alat (misal: esp32_trap_01) ke akun Anda untuk mulai memantau deteksi hama.",
					"latest_detection":      nil,
					"all_detections":        []models.InsectDetection{},
					"recent_detections":     []models.InsectDetection{},
					"server_time":           now,
				},
			})
			return
		}
	}

	// Filter tanggal spesifik jika dipanggil oleh client (opsional: YYYY-MM-DD)
	filterDateStr := c.Query("date")
	hasDateFilter := false
	var filterDateStart, filterDateEnd time.Time
	if filterDateStr != "" {
		if t, parseErr := time.ParseInLocation("2006-01-02", filterDateStr, loc); parseErr == nil {
			hasDateFilter = true
			filterDateStart = t
			filterDateEnd = t.AddDate(0, 0, 1)
		}
	}

	// ── 1. REKAPITULASI HARI INI (Otomatis Reset Setiap Hari Pukul 00:00) ──────
	var todaySensorDetected int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ?", startOfDay), deviceID, allowedIDs, isAdmin).Count(&todaySensorDetected)

	var todayAiDead int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ? AND ai_prediction_class = 1", startOfDay), deviceID, allowedIDs, isAdmin).Count(&todayAiDead)

	var todayEscaped int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ? AND ai_status_label = ?", startOfDay, "Hama Kabur"), deviceID, allowedIDs, isAdmin).Count(&todayEscaped)

	var todayAnomaly int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ? AND ai_status_label = ?", startOfDay, "Gangguan Objek"), deviceID, allowedIDs, isAdmin).Count(&todayAnomaly)

	var todayEffectivenessRate float64 = 0.0
	if todaySensorDetected > 0 {
		todayEffectivenessRate = math.Round((float64(todayAiDead)/float64(todaySensorDetected))*1000) / 10
	}

	// ── 2. REKAPITULASI SIKLUS AKTIF 30 HARI ──────────────────────────────────
	var cycleSensorDetected int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ?", cycleStartDate), deviceID, allowedIDs, isAdmin).Count(&cycleSensorDetected)

	var cycleAiDead int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ? AND ai_prediction_class = 1", cycleStartDate), deviceID, allowedIDs, isAdmin).Count(&cycleAiDead)

	var cycleEscaped int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ? AND ai_status_label = ?", cycleStartDate, "Hama Kabur"), deviceID, allowedIDs, isAdmin).Count(&cycleEscaped)

	var cycleAnomaly int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ? AND ai_status_label = ?", cycleStartDate, "Gangguan Objek"), deviceID, allowedIDs, isAdmin).Count(&cycleAnomaly)

	var cycleEffectivenessRate float64 = 0.0
	if cycleSensorDetected > 0 {
		cycleEffectivenessRate = math.Round((float64(cycleAiDead)/float64(cycleSensorDetected))*1000) / 10
	}

	// ── 3. REKAPITULASI KESELURUHAN (ALL-TIME HISTORICAL) ─────────────────────
	var totalSensorDetected int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}), deviceID, allowedIDs, isAdmin).Count(&totalSensorDetected)

	var totalAiDead int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("ai_prediction_class = 1"), deviceID, allowedIDs, isAdmin).Count(&totalAiDead)

	var totalEscaped int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("ai_status_label = ?", "Hama Kabur"), deviceID, allowedIDs, isAdmin).Count(&totalEscaped)

	var totalAnomaly int64
	scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("ai_status_label = ?", "Gangguan Objek"), deviceID, allowedIDs, isAdmin).Count(&totalAnomaly)

	var allEffectivenessRate float64 = 0.0
	if totalSensorDetected > 0 {
		allEffectivenessRate = math.Round((float64(totalAiDead)/float64(totalSensorDetected))*1000) / 10
	}

	// ── 4. DETEKSI TERAKHIR & STATUS BLOWER AKTIF 10 DETIK ───────────────────
	var latestDetection models.InsectDetection
	latestQuery := scopeInsectQuery(config.DB.Model(&models.InsectDetection{}), deviceID, allowedIDs, isAdmin)
	hasLatest := latestQuery.Order("detected_at DESC").First(&latestDetection).Error == nil

	isBlowerActive := false
	blowerRemainingSec := 0
	if hasLatest {
		elapsedSec := int(time.Since(latestDetection.DetectedAt).Seconds())
		blowerDuration := latestDetection.BlowerSec
		if blowerDuration <= 0 {
			blowerDuration = 10
		}
		if elapsedSec < blowerDuration {
			isBlowerActive = true
			blowerRemainingSec = blowerDuration - elapsedSec
		}
	}

	// ── 5. EVALUASI STATUS BAHAYA SAWAH HARI INI ─────────────────────────────
	danger := AssessFarmDanger(todayAiDead)

	// ── 6. LOG DETEKSI DALAM SIKLUS 30 HARI AKTIF ────────────────────────────
	var cycleDetections []models.InsectDetection
	historyQuery := scopeInsectQuery(config.DB.Model(&models.InsectDetection{}).Where("detected_at >= ?", cycleStartDate), deviceID, allowedIDs, isAdmin)
	if hasDateFilter {
		historyQuery = historyQuery.Where("detected_at >= ? AND detected_at < ?", filterDateStart, filterDateEnd)
	}
	historyQuery.Order("detected_at DESC").Find(&cycleDetections)

	displayDeviceID := deviceID
	if displayDeviceID == "" && len(allowedIDs) > 0 {
		displayDeviceID = allowedIDs[0]
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"device_id":  displayDeviceID,
			"has_device": isAdmin || len(allowedIDs) > 0,
			"devices":    allowedIDs,
			// Rekapitulasi Card (Hari Ini - Reset Tiap 24 Jam)
			"today_sensor_detected": todaySensorDetected,
			"today_ai_dead":         todayAiDead,
			"today_escaped":         todayEscaped,
			"today_anomaly":         todayAnomaly,
			"today_effectiveness":   todayEffectivenessRate,
			"start_of_day":          startOfDay,
			// Siklus 30 Hari Aktif (Otomatis Reset Setiap 30 Hari)
			"cycle_days":            30,
			"cycle_start_date":      cycleStartDate,
			"cycle_sensor_detected": cycleSensorDetected,
			"cycle_ai_dead":         cycleAiDead,
			"cycle_escaped":         cycleEscaped,
			"cycle_anomaly":         cycleAnomaly,
			"cycle_effectiveness":   cycleEffectivenessRate,
			// Rekapitulasi Keseluruhan (All-time Archive)
			"total_sensor_detected": totalSensorDetected,
			"total_ai_dead":         totalAiDead,
			"total_escaped":         totalEscaped,
			"total_anomaly":         totalAnomaly,
			"effectiveness_rate":    allEffectivenessRate,
			// Status Blower 10 Detik
			"is_blower_active":     isBlowerActive,
			"blower_remaining_sec": blowerRemainingSec,
			"blower_standard_sec":  10,
			// Tingkat Kerawanan & Rekomendasi Sawah
			"danger_level":     danger.Level,
			"danger_color":     danger.Color,
			"danger_badge":     danger.Badge,
			"recommendation":   danger.Recommendation,
			"latest_detection": latestDetection,
			// Log Deteksi Siklus 30 Hari Aktif
			"all_detections":    cycleDetections,
			"recent_detections": cycleDetections,
			"server_time":       now,
		},
	})
}

// GetInsectHistory menangani HTTP GET /api/v1/insects/history (riwayat dengan pagination)
func GetInsectHistory(c *gin.Context) {
	deviceID := strings.TrimSpace(c.Query("device_id"))
	allowedIDs, isAdmin := resolveUserDeviceIDs(c)
	if !isAdmin {
		if deviceID != "" {
			found := false
			for _, id := range allowedIDs {
				if id == deviceID {
					found = true
					break
				}
			}
			if !found {
				c.JSON(http.StatusOK, gin.H{"success": true, "data": []models.InsectDetection{}, "total": 0, "page": 1, "limit": 20})
				return
			}
		} else if len(allowedIDs) == 0 {
			c.JSON(http.StatusOK, gin.H{"success": true, "data": []models.InsectDetection{}, "total": 0, "page": 1, "limit": 20})
			return
		}
	}

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	query := scopeInsectQuery(config.DB.Model(&models.InsectDetection{}), deviceID, allowedIDs, isAdmin)

	var total int64
	query.Count(&total)

	var detections []models.InsectDetection
	query.Order("detected_at DESC").Offset(offset).Limit(limit).Find(&detections)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"items": detections,
			"total": total,
			"page":  page,
			"limit": limit,
		},
	})
}

// ResetInsectData endpoint opsional untuk membersihkan data testing
func ResetInsectData(c *gin.Context) {
	deviceID := c.Query("device_id")
	tx := config.DB
	if deviceID != "" {
		tx = tx.Where("device_id = ?", deviceID)
	} else {
		tx = tx.Where("1 = 1")
	}
	if err := tx.Delete(&models.InsectDetection{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Data deteksi serangga berhasil direset",
	})
}
