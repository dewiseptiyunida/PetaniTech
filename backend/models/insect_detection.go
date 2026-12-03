package models

import "time"

// InsectDetection merepresentasikan data log deteksi hama dari alat IoT ESP32 Smart Trap
type InsectDetection struct {
	ID                uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	DeviceID          string    `gorm:"type:varchar(64);index;not null" json:"device_id"`
	SensorCount       int       `gorm:"default:0" json:"sensor_count"`
	DurasiHalanganMs  float64   `gorm:"type:numeric(10,2);not null" json:"durasi_halangan_ms"`
	BlowerSec         int       `gorm:"default:10" json:"blower_sec"`
	AiPredictionClass int       `gorm:"type:smallint;not null" json:"ai_prediction_class"` // 0 atau 1
	AiStatusLabel     string    `gorm:"type:varchar(50);not null" json:"ai_status_label"` // "Mati Tersedot", "Hama Kabur", "Gangguan Objek"
	DetectedAt        time.Time `gorm:"index;not null" json:"detected_at"`
	CreatedAt         time.Time `gorm:"autoCreateTime" json:"created_at"`
}

// TableName menentukan nama tabel di database PostgreSQL
func (InsectDetection) TableName() string {
	return "insect_detections"
}

