package controllers

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"backend-petani-tech/config"
	"backend-petani-tech/models"
)

func resolveContextUserID(c *gin.Context) string {
	if id := strings.TrimSpace(c.GetString("user_id")); id != "" {
		return id
	}
	return strings.TrimSpace(c.GetString("userID"))
}

// resolveUserDeviceIDs returns all device_id values owned by userID, plus whether the user is an admin.
func resolveUserDeviceIDs(c *gin.Context) (deviceIDs []string, isAdmin bool) {
	role := strings.ToLower(strings.TrimSpace(c.GetString("role")))
	if role == "admin" {
		return nil, true
	}
	userID := resolveContextUserID(c)
	if userID == "" {
		return []string{}, false
	}
	var devices []models.IoTDevice
	if err := config.DB.Where("user_id = ?", userID).Order("created_at ASC").Find(&devices).Error; err != nil {
		return []string{}, false
	}
	ids := make([]string, 0, len(devices))
	for _, d := range devices {
		if strings.TrimSpace(d.DeviceID) != "" {
			ids = append(ids, d.DeviceID)
		}
	}
	return ids, false
}

// GetMyIoTDevices handles GET /api/v1/devices/my
func GetMyIoTDevices(c *gin.Context) {
	userID := resolveContextUserID(c)
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Autentikasi diperlukan"})
		return
	}
	var devices []models.IoTDevice
	if err := config.DB.Where("user_id = ?", userID).Order("created_at ASC").Find(&devices).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar alat"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    devices,
	})
}

// ClaimIoTDevice handles POST /api/v1/devices/claim
func ClaimIoTDevice(c *gin.Context) {
	userID := resolveContextUserID(c)
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Autentikasi diperlukan"})
		return
	}

	var input struct {
		DeviceID   string `json:"device_id" binding:"required"`
		DeviceName string `json:"device_name"`
		DeviceType string `json:"device_type"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID alat (device_id) wajib diisi"})
		return
	}

	deviceID := strings.TrimSpace(input.DeviceID)
	if deviceID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID alat (device_id) tidak boleh kosong"})
		return
	}

	deviceName := strings.TrimSpace(input.DeviceName)
	if deviceName == "" {
		deviceName = "Smart Trap Padi"
	}
	deviceType := strings.TrimSpace(input.DeviceType)
	if deviceType == "" {
		deviceType = "insect_trap"
	}

	now := time.Now()
	var existing models.IoTDevice
	err := config.DB.Where("device_id = ?", deviceID).First(&existing).Error
	if err == nil {
		if existing.UserID != "" && existing.UserID != userID {
			c.JSON(http.StatusConflict, gin.H{
				"error": "Alat ini sudah terhubung ke akun lain. Lepas alat dari akun sebelumnya terlebih dahulu.",
			})
			return
		}
		updates := map[string]interface{}{
			"user_id":     userID,
			"device_name": deviceName,
			"claimed_at":  &now,
		}
		if err := config.DB.Model(&existing).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghubungkan alat"})
			return
		}
		existing.UserID = userID
		existing.DeviceName = deviceName
		existing.ClaimedAt = &now
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "Alat berhasil dihubungkan ke akun Anda",
			"data":    existing,
		})
		return
	}

	device := models.IoTDevice{
		ID:         "dev-" + uuid.NewString()[:8],
		DeviceID:   deviceID,
		UserID:     userID,
		DeviceName: deviceName,
		DeviceType: deviceType,
		ClaimedAt:  &now,
	}
	if err := config.DB.Create(&device).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mendaftarkan alat: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": "Alat berhasil dihubungkan ke akun Anda",
		"data":    device,
	})
}

// UnclaimIoTDevice handles DELETE /api/v1/devices/:deviceId
func UnclaimIoTDevice(c *gin.Context) {
	userID := resolveContextUserID(c)
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Autentikasi diperlukan"})
		return
	}
	deviceID := strings.TrimSpace(c.Param("deviceId"))
	if deviceID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID alat tidak valid"})
		return
	}

	var existing models.IoTDevice
	if err := config.DB.Where("device_id = ? AND user_id = ?", deviceID, userID).First(&existing).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Alat tidak ditemukan di akun Anda"})
		return
	}

	if err := config.DB.Model(&existing).Updates(map[string]interface{}{
		"user_id":    "",
		"claimed_at": nil,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal melepas alat"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Alat berhasil dilepas dari akun Anda",
	})
}
