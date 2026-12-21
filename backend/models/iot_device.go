package models

import "time"

type IoTDevice struct {
	ID         string     `gorm:"primaryKey;type:varchar(64)" json:"id"`
	DeviceID   string     `gorm:"uniqueIndex;type:varchar(64);not null" json:"device_id"`
	UserID     string     `gorm:"index;type:varchar(64)" json:"user_id"`
	DeviceName string     `gorm:"type:varchar(120)" json:"device_name"`
	DeviceType string     `gorm:"type:varchar(64);default:'insect_trap'" json:"device_type"`
	ClaimedAt  *time.Time `json:"claimed_at"`
	CreatedAt  time.Time  `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt  time.Time  `gorm:"autoUpdateTime" json:"updated_at"`
}
