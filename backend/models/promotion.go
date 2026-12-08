package models

import "time"

type Promotion struct {
	ID             string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	SellerID       string    `gorm:"type:varchar(64);index" json:"sellerId"`
	StoreName      string    `gorm:"type:varchar(255)" json:"storeName"`
	Code           string    `gorm:"type:varchar(64);index" json:"code"`
	Name           string    `gorm:"type:varchar(255);not null" json:"name"`
	Type           string    `gorm:"type:varchar(50);default:'Diskon Produk'" json:"type"` // Diskon Produk | Voucher | Campaign
	DiscountType   string    `gorm:"type:varchar(20);default:'percentage'" json:"discountType"` // percentage | fixed
	DiscountValue  float64   `gorm:"type:numeric(12,2)" json:"discountValue"`
	MaxDiscount    float64   `gorm:"type:numeric(12,2);default:0" json:"maxDiscount"`
	MinPurchase    float64   `gorm:"type:numeric(12,2);default:0" json:"minPurchase"`
	TargetCategory string    `gorm:"type:varchar(100);default:'Semua Kategori'" json:"targetCategory"`
	StartDate      string    `gorm:"type:varchar(50)" json:"startDate"`
	EndDate        string    `gorm:"type:varchar(50)" json:"endDate"`
	Status         string    `gorm:"type:varchar(30);default:'Aktif'" json:"status"` // Aktif | Akan Datang | Berakhir | Nonaktif
	UsedCount      int       `gorm:"default:0" json:"usedCount"`
	TotalQuota     int       `gorm:"default:100" json:"totalQuota"`
	CreatedAt      time.Time `gorm:"autoCreateTime" json:"createdAt"`
	UpdatedAt      time.Time `gorm:"autoUpdateTime" json:"updatedAt"`
}
