package models

import "time"

type NotificationRead struct {
	ID             uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID         string    `gorm:"type:varchar(64);index:idx_user_notif,unique;not null" json:"userId"`
	NotificationID string    `gorm:"type:varchar(128);index:idx_user_notif,unique;not null" json:"notificationId"`
	ReadAt         time.Time `gorm:"autoCreateTime" json:"readAt"`
}
