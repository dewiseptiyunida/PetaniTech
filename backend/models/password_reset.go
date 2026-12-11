package models

import "time"

type PasswordResetToken struct {
	ID             string     `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Email          string     `gorm:"type:varchar(255);index;not null" json:"email"`
	CodeHash       string     `gorm:"type:varchar(128);not null" json:"-"`
	ResetTokenHash string     `gorm:"type:varchar(128)" json:"-"`
	VerifiedAt     *time.Time `json:"verified_at,omitempty"`
	ExpiresAt      time.Time  `gorm:"index;not null" json:"expires_at"`
	Used           bool       `gorm:"default:false" json:"used"`
	CreatedAt      time.Time  `gorm:"autoCreateTime" json:"created_at"`
}
