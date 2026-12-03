package models

import "time"

type UserAddress struct {
	ID          string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	UserID      string    `gorm:"type:varchar(64);index;not null" json:"userId"`
	Label       string    `gorm:"type:varchar(100);not null" json:"label"`
	IsDefault   bool      `gorm:"default:false" json:"isDefault"`
	Receiver    string    `gorm:"type:varchar(255);not null" json:"receiver"`
	Phone       string    `gorm:"type:varchar(50)" json:"phone"`
	FullAddress string    `gorm:"type:text;not null" json:"fullAddress"`
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time `gorm:"autoUpdateTime" json:"updatedAt"`
}
