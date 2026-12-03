package models

import "time"

type ProductReview struct {
	ID             string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	OrderID        string    `gorm:"type:varchar(64);index;not null" json:"orderId"`
	ProductID      string    `gorm:"type:varchar(64);index" json:"productId,omitempty"`
	ProductName    string    `gorm:"type:varchar(255);index;not null" json:"productName"`
	Variant        string    `gorm:"type:varchar(100)" json:"variant,omitempty"`
	UserID         string    `gorm:"type:varchar(64);index" json:"userId,omitempty"`
	UserName       string    `gorm:"type:varchar(255);not null" json:"userName"`
	UserAvatar     string    `gorm:"type:text" json:"userAvatar,omitempty"`
	Rating         int       `gorm:"not null" json:"rating"`
	CourierRating  int       `gorm:"default:0" json:"courierRating"`
	Comment        string    `gorm:"type:text;not null" json:"comment"`
	PhotoPathsJSON string    `gorm:"column:photo_paths_json;type:text" json:"-"`
	PhotoPaths     []string  `gorm:"-" json:"photoPaths"`
	CreatedAt      time.Time `gorm:"autoCreateTime" json:"createdAt"`
}
