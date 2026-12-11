package models

import "time"

type ChatRoom struct {
	ID            string        `gorm:"primaryKey;type:varchar(64)" json:"id"`
	StoreName     string        `gorm:"type:varchar(255);index;not null" json:"storeName"`
	StoreID       string        `gorm:"type:varchar(64)" json:"storeId"`
	StoreAvatar   string        `gorm:"type:text" json:"storeAvatar"`
	BuyerName     string        `gorm:"type:varchar(255);index;not null" json:"buyerName"`
	BuyerID       string        `gorm:"type:varchar(64)" json:"buyerId"`
	BuyerAvatar   string        `gorm:"type:text" json:"buyerAvatar"`
	LastMessage   string        `gorm:"type:text" json:"lastMessage"`
	LastMessageAt time.Time     `json:"lastMessageAt"`
	BuyerUnread   int           `gorm:"default:0" json:"buyerUnread"`
	SellerUnread  int           `gorm:"default:0" json:"sellerUnread"`
	CreatedAt     time.Time     `gorm:"autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time     `gorm:"autoUpdateTime" json:"updatedAt"`
	Messages      []ChatMessage `gorm:"foreignKey:RoomID;constraint:OnDelete:CASCADE" json:"messages,omitempty"`
}

type ChatMessage struct {
	ID           string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	RoomID       string    `gorm:"type:varchar(64);index;not null" json:"roomId"`
	SenderType   string    `gorm:"type:varchar(20);not null" json:"senderType"` // "buyer" | "seller"
	SenderName   string    `gorm:"type:varchar(255);not null" json:"senderName"`
	MessageType  string    `gorm:"type:varchar(32);default:'text'" json:"messageType"` // "text" | "image" | "product" | "order"
	Message      string    `gorm:"type:text;not null" json:"message"`
	ImageURL     string    `gorm:"type:text" json:"imageUrl,omitempty"`
	ProductID    string    `gorm:"type:varchar(64)" json:"productId,omitempty"`
	ProductName  string    `gorm:"type:varchar(255)" json:"productName,omitempty"`
	ProductPrice float64   `gorm:"default:0" json:"productPrice,omitempty"`
	ProductImage string    `gorm:"type:text" json:"productImage,omitempty"`
	OrderID      string    `gorm:"type:varchar(64)" json:"orderId,omitempty"`
	OrderNumber  string    `gorm:"type:varchar(64)" json:"orderNumber,omitempty"`
	OrderStatus  string    `gorm:"type:varchar(64)" json:"orderStatus,omitempty"`
	OrderTotal   float64   `gorm:"default:0" json:"orderTotal,omitempty"`
	IsRead       bool      `gorm:"default:false" json:"isRead"`
	CreatedAt    time.Time `gorm:"autoCreateTime" json:"createdAt"`
}
