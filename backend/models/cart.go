package models

import "time"

type CartItem struct {
	ID            string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	UserID        string    `gorm:"type:varchar(64);index;not null" json:"userId"`
	ProductID     string    `gorm:"type:varchar(64)" json:"productId,omitempty"`
	Name          string    `gorm:"type:varchar(255);not null" json:"name"`
	Category      string    `gorm:"type:varchar(100)" json:"category"`
	Price         int       `gorm:"default:0" json:"price"`
	IconCodePoint int       `gorm:"default:0" json:"iconCodePoint"`
	ShopName      string    `gorm:"type:varchar(255)" json:"shopName"`
	Variant       string    `gorm:"type:varchar(255)" json:"variant,omitempty"`
	Image         string    `gorm:"type:text" json:"image,omitempty"`
	Quantity      int       `gorm:"default:1" json:"quantity"`
	Stock         int       `gorm:"default:0" json:"stock,omitempty"`
	IsSelected    bool      `gorm:"default:false" json:"isSelected"`
	SortOrder     int       `gorm:"default:0" json:"sortOrder"`
	CreatedAt     time.Time `gorm:"autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time `gorm:"autoUpdateTime" json:"updatedAt"`
}
