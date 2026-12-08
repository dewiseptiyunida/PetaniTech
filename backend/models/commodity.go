package models

import "time"

type Commodity struct {
	ID        string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Name      string    `gorm:"type:varchar(120);not null" json:"name"`
	Unit      string    `gorm:"type:varchar(50);default:'Kg'" json:"unit"`
	Category  string    `gorm:"type:varchar(80);default:'Tanaman Pangan'" json:"category"`
	Status    string    `gorm:"type:varchar(30);default:'published'" json:"status"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}
