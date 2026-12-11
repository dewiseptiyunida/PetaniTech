package controllers

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
)

// resolveBuyerInfo dynamically looks up the real buyer account from models.User
// and returns their registered avatar, ID, and actual account name.
func resolveBuyerInfo(buyerID string, buyerName string, currentAvatar string) (string, string, string) {
	resolvedAvatar := strings.TrimSpace(currentAvatar)
	resolvedID := strings.TrimSpace(buyerID)
	resolvedName := strings.TrimSpace(buyerName)

	// Discard legacy stock photos from Unsplash
	if strings.Contains(resolvedAvatar, "unsplash.com") {
		resolvedAvatar = ""
	}

	var user models.User
	if resolvedID != "" && !strings.HasPrefix(resolvedID, "usr-buyer") {
		config.DB.Where("id = ?", resolvedID).First(&user)
	}
	if user.ID == "" && resolvedName != "" {
		config.DB.Where("LOWER(TRIM(CONCAT(first_name, ' ', last_name))) = LOWER(?) OR LOWER(first_name) = LOWER(?) OR LOWER(email) = LOWER(?)",
			resolvedName, resolvedName, resolvedName).First(&user)
	}

	if user.ID != "" {
		resolvedID = user.ID
		uName := strings.TrimSpace(user.FirstName + " " + user.LastName)
		if uName != "" {
			resolvedName = uName
		}
		if strings.TrimSpace(user.Avatar) != "" {
			av := strings.TrimSpace(user.Avatar)
			if !strings.HasPrefix(av, "http://") && !strings.HasPrefix(av, "https://") {
				clean := strings.TrimPrefix(av, "/")
				clean = strings.TrimPrefix(clean, "api/v1/")
				clean = strings.TrimPrefix(clean, "assets/")
				av = "/assets/" + clean
			}
			resolvedAvatar = av
		}
	}

	return resolvedAvatar, resolvedID, resolvedName
}

// resolveSellerInfo dynamically looks up the seller account from models.Seller
// and returns their store avatar, store ID, and store name.
func resolveSellerInfo(storeID string, storeName string, currentStoreAvatar string) (string, string, string) {
	resolvedAvatar := strings.TrimSpace(currentStoreAvatar)
	resolvedID := strings.TrimSpace(storeID)
	resolvedName := strings.TrimSpace(storeName)

	var seller models.Seller
	if resolvedID != "" {
		config.DB.Where("id = ? OR store_id = ?", resolvedID, resolvedID).First(&seller)
	}
	if seller.ID == "" && resolvedName != "" {
		config.DB.Where("LOWER(store_name) = LOWER(?) OR LOWER(name) = LOWER(?)", resolvedName, resolvedName).First(&seller)
	}

	if seller.ID != "" {
		resolvedID = seller.ID
		if strings.TrimSpace(seller.StoreName) != "" {
			resolvedName = strings.TrimSpace(seller.StoreName)
		}
		if strings.TrimSpace(seller.Avatar) != "" {
			av := strings.TrimSpace(seller.Avatar)
			if !strings.HasPrefix(av, "http://") && !strings.HasPrefix(av, "https://") {
				clean := strings.TrimPrefix(av, "/")
				clean = strings.TrimPrefix(clean, "api/v1/")
				clean = strings.TrimPrefix(clean, "assets/")
				clean = strings.TrimPrefix(clean, "uploads/")
				av = "/assets/" + clean
			}
			resolvedAvatar = av
		}
	}

	return resolvedAvatar, resolvedID, resolvedName
}

func syncRoomParticipants(room *models.ChatRoom) {
	if room == nil {
		return
	}
	newAvatar, newID, newName := resolveBuyerInfo(room.BuyerID, room.BuyerName, room.BuyerAvatar)
	newStoreAvatar, newStoreID, newStoreName := resolveSellerInfo(room.StoreID, room.StoreName, room.StoreAvatar)
	updates := map[string]interface{}{}
	if newAvatar != "" && newAvatar != room.BuyerAvatar {
		room.BuyerAvatar = newAvatar
		updates["buyer_avatar"] = newAvatar
	}
	if newID != "" && (room.BuyerID == "" || strings.HasPrefix(room.BuyerID, "usr-buyer")) {
		room.BuyerID = newID
		updates["buyer_id"] = newID
	}
	if newName != "" && newName != room.BuyerName {
		room.BuyerName = newName
		updates["buyer_name"] = newName
	}
	if newStoreAvatar != "" && newStoreAvatar != room.StoreAvatar {
		room.StoreAvatar = newStoreAvatar
		updates["store_avatar"] = newStoreAvatar
	}
	if newStoreID != "" && room.StoreID == "" {
		room.StoreID = newStoreID
		updates["store_id"] = newStoreID
	}
	if newStoreName != "" && room.StoreName == "" {
		room.StoreName = newStoreName
		updates["store_name"] = newStoreName
	}
	if len(updates) > 0 {
		config.DB.Model(room).Updates(updates)
	}
}

// GetChatRooms handles GET /api/v1/chats and /api/v1/seller/chats
func GetChatRooms(c *gin.Context) {
	var rooms []models.ChatRoom
	query := config.DB.Model(&models.ChatRoom{})

	// If called on /seller/chats with an authenticated seller token, scope rooms to that seller
	isSellerRoute := strings.Contains(c.FullPath(), "/seller/chats")
	if isSellerRoute {
		if seller, err := requireAuthenticatedSeller(c); err == nil && seller != nil {
			query = query.Where(
				"(store_id = ? OR store_id = ? OR LOWER(store_name) = LOWER(?))",
				seller.ID, seller.StoreID, seller.StoreName,
			)
		}
	}

	if storeName := strings.TrimSpace(c.Query("store_name")); storeName != "" {
		query = query.Where("LOWER(store_name) LIKE ?", "%"+strings.ToLower(storeName)+"%")
	}
	if storeID := strings.TrimSpace(c.Query("store_id")); storeID != "" {
		query = query.Where("store_id = ?", storeID)
	}

	buyerID := strings.TrimSpace(c.Query("buyer_id"))
	buyerName := strings.TrimSpace(c.Query("buyer_name"))
	if buyerID != "" && buyerName != "" {
		_, resID, resName := resolveBuyerInfo(buyerID, buyerName, "")
		targetID := buyerID
		if resID != "" && !strings.HasPrefix(resID, "usr-buyer") {
			targetID = resID
		}
		query = query.Where(
			"(buyer_id = ? OR LOWER(buyer_name) = LOWER(?) OR LOWER(buyer_name) = LOWER(?))",
			targetID, resName, buyerName,
		)
	} else if buyerID != "" {
		query = query.Where("buyer_id = ?", buyerID)
	} else if buyerName != "" {
		_, resID, resName := resolveBuyerInfo("", buyerName, "")
		if resID != "" && !strings.HasPrefix(resID, "usr-buyer") {
			query = query.Where(
				"(buyer_id = ? OR LOWER(buyer_name) = LOWER(?) OR LOWER(buyer_name) = LOWER(?))",
				resID, resName, buyerName,
			)
		} else {
			query = query.Where("LOWER(buyer_name) = LOWER(?) OR LOWER(buyer_name) = LOWER(?)", resName, buyerName)
		}
	}

	if search := strings.TrimSpace(c.Query("search")); search != "" {
		q := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(store_name) LIKE ? OR LOWER(buyer_name) LIKE ? OR LOWER(last_message) LIKE ?", q, q, q)
	}

	query = query.Order("last_message_at DESC, updated_at DESC")

	if err := query.Find(&rooms).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat daftar chat: " + err.Error()})
		return
	}

	for i := range rooms {
		syncRoomParticipants(&rooms[i])
	}

	c.JSON(http.StatusOK, rooms)
}

// GetChatRoomByID handles GET /api/v1/chats/:id
func GetChatRoomByID(c *gin.Context) {
	id := c.Param("id")
	var room models.ChatRoom

	if err := config.DB.Where("id = ?", id).First(&room).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
		return
	}

	syncRoomParticipants(&room)
	c.JSON(http.StatusOK, room)
}

func findChatRoomForParticipants(storeID, storeName, buyerID, buyerName string) (models.ChatRoom, bool) {
	var room models.ChatRoom
	_, resolvedStoreID, resolvedStoreName := resolveSellerInfo(storeID, storeName, "")
	_, resolvedBuyerID, resolvedBuyerName := resolveBuyerInfo(buyerID, buyerName, "")

	q := config.DB.Model(&models.ChatRoom{})
	// Scope to the specific store
	if resolvedStoreID != "" && resolvedStoreName != "" {
		q = q.Where("(store_id = ? OR LOWER(store_name) = LOWER(?))", resolvedStoreID, resolvedStoreName)
	} else if resolvedStoreID != "" {
		q = q.Where("store_id = ?", resolvedStoreID)
	} else if resolvedStoreName != "" {
		q = q.Where("LOWER(store_name) = LOWER(?)", resolvedStoreName)
	} else if strings.TrimSpace(storeName) != "" {
		q = q.Where("LOWER(store_name) = LOWER(?)", strings.TrimSpace(storeName))
	}

	// Scope to the specific buyer
	if resolvedBuyerID != "" && !strings.HasPrefix(resolvedBuyerID, "usr-buyer") && resolvedBuyerName != "" {
		q = q.Where("(buyer_id = ? OR LOWER(buyer_name) = LOWER(?))", resolvedBuyerID, resolvedBuyerName)
	} else if resolvedBuyerID != "" && !strings.HasPrefix(resolvedBuyerID, "usr-buyer") {
		q = q.Where("buyer_id = ?", resolvedBuyerID)
	} else if resolvedBuyerName != "" {
		q = q.Where("LOWER(buyer_name) = LOWER(?)", resolvedBuyerName)
	} else if strings.TrimSpace(buyerName) != "" {
		q = q.Where("LOWER(buyer_name) = LOWER(?)", strings.TrimSpace(buyerName))
	} else {
		return room, false
	}

	if err := q.Order("last_message_at DESC").First(&room).Error; err == nil {
		return room, true
	}
	return room, false
}

// GetChatMessages handles GET /api/v1/chats/:id/messages
func GetChatMessages(c *gin.Context) {
	roomID := c.Param("id")

	if roomID == "find" || roomID == "by-store" {
		storeName := strings.TrimSpace(c.Query("store_name"))
		storeID := strings.TrimSpace(c.Query("store_id"))
		buyerName := strings.TrimSpace(c.Query("buyer_name"))
		buyerID := strings.TrimSpace(c.Query("buyer_id"))

		room, found := findChatRoomForParticipants(storeID, storeName, buyerID, buyerName)
		if found {
			roomID = room.ID
			c.Header("X-Room-Id", room.ID)
		} else {
			c.JSON(http.StatusOK, []models.ChatMessage{})
			return
		}
	}

	var messages []models.ChatMessage
	if err := config.DB.Where("room_id = ?", roomID).Order("created_at ASC").Find(&messages).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat pesan: " + err.Error()})
		return
	}

	c.Header("X-Room-Id", roomID)
	c.JSON(http.StatusOK, messages)
}

type SendMessageInput struct {
	RoomID       string  `json:"roomId"`
	StoreName    string  `json:"storeName"`
	StoreID      string  `json:"storeId"`
	BuyerName    string  `json:"buyerName"`
	BuyerID      string  `json:"buyerId"`
	BuyerAvatar  string  `json:"buyerAvatar"`
	SenderType   string  `json:"senderType" binding:"required"` // "buyer" | "seller"
	SenderName   string  `json:"senderName" binding:"required"`
	MessageType  string  `json:"messageType"` // "text" | "image" | "product" | "order"
	Message      string  `json:"message"`
	ImageURL     string  `json:"imageUrl"`
	ProductID    string  `json:"productId"`
	ProductName  string  `json:"productName"`
	ProductPrice float64 `json:"productPrice"`
	ProductImage string  `json:"productImage"`
	OrderID      string  `json:"orderId"`
	OrderNumber  string  `json:"orderNumber"`
	OrderStatus  string  `json:"orderStatus"`
	OrderTotal   float64 `json:"orderTotal"`
}

// SendMessage handles POST /api/v1/chats/messages
func SendMessage(c *gin.Context) {
	var input SendMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Input tidak valid: " + err.Error()})
		return
	}

	msgType := strings.ToLower(strings.TrimSpace(input.MessageType))
	if msgType == "" {
		if strings.TrimSpace(input.ImageURL) != "" {
			msgType = "image"
		} else if strings.TrimSpace(input.OrderNumber) != "" || strings.TrimSpace(input.OrderID) != "" {
			msgType = "order"
		} else if strings.TrimSpace(input.ProductName) != "" && strings.TrimSpace(input.Message) == "" {
			msgType = "product"
		} else {
			msgType = "text"
		}
	}

	cleanMsg := strings.TrimSpace(input.Message)
	if cleanMsg == "" {
		switch msgType {
		case "image":
			cleanMsg = "Mengirim foto"
		case "product":
			cleanMsg = "Produk: " + strings.TrimSpace(input.ProductName)
		case "order":
			cleanMsg = "Pesanan #" + strings.TrimSpace(input.OrderNumber)
		default:
			c.JSON(http.StatusBadRequest, gin.H{"message": "Pesan tidak boleh kosong"})
			return
		}
	}

	now := time.Now()
	var room models.ChatRoom
	foundRoom := false

	// If seller is authenticated, ensure we use their canonical store info
	if strings.EqualFold(input.SenderType, "seller") {
		if seller, err := requireAuthenticatedSeller(c); err == nil && seller != nil {
			if strings.TrimSpace(input.StoreID) == "" {
				input.StoreID = seller.ID
			}
			if strings.TrimSpace(input.StoreName) == "" {
				input.StoreName = seller.StoreName
			}
		}
	}

	resolvedAvatar, resolvedBuyerID, resolvedBuyerName := resolveBuyerInfo(input.BuyerID, input.BuyerName, input.BuyerAvatar)
	resolvedStoreAvatar, resolvedStoreID, resolvedStoreName := resolveSellerInfo(input.StoreID, input.StoreName, "")

	// 1. Find room by explicit RoomID
	if strings.TrimSpace(input.RoomID) != "" {
		if err := config.DB.Where("id = ?", strings.TrimSpace(input.RoomID)).First(&room).Error; err == nil {
			foundRoom = true
		}
	}

	// 2. Find room matching the exact (store, buyer) pair
	if !foundRoom {
		if matched, ok := findChatRoomForParticipants(input.StoreID, input.StoreName, input.BuyerID, input.BuyerName); ok {
			room = matched
			foundRoom = true
		}
	}

	if foundRoom {
		syncRoomParticipants(&room)
	} else {
		sName := resolvedStoreName
		if sName == "" {
			sName = strings.TrimSpace(input.StoreName)
		}
		if sName == "" {
			sName = "Toko PetaniTech"
		}
		bName := resolvedBuyerName
		if bName == "" {
			bName = strings.TrimSpace(input.BuyerName)
		}
		if bName == "" {
			bName = strings.TrimSpace(input.SenderName)
		}
		sID := resolvedStoreID
		if sID == "" {
			sID = strings.TrimSpace(input.StoreID)
		}

		room = models.ChatRoom{
			ID:            fmt.Sprintf("room-%d", now.UnixNano()),
			StoreName:     sName,
			StoreID:       sID,
			StoreAvatar:   resolvedStoreAvatar,
			BuyerName:     bName,
			BuyerID:       resolvedBuyerID,
			BuyerAvatar:   resolvedAvatar,
			LastMessage:   cleanMsg,
			LastMessageAt: now,
			BuyerUnread:   0,
			SellerUnread:  0,
		}

		if err := config.DB.Create(&room).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal membuat ruang obrolan: " + err.Error()})
			return
		}
	}

	msg := models.ChatMessage{
		ID:           fmt.Sprintf("msg-%d", now.UnixNano()),
		RoomID:       room.ID,
		SenderType:   input.SenderType,
		SenderName:   input.SenderName,
		MessageType:  msgType,
		Message:      cleanMsg,
		ImageURL:     strings.TrimSpace(input.ImageURL),
		ProductID:    strings.TrimSpace(input.ProductID),
		ProductName:  strings.TrimSpace(input.ProductName),
		ProductPrice: input.ProductPrice,
		ProductImage: strings.TrimSpace(input.ProductImage),
		OrderID:      strings.TrimSpace(input.OrderID),
		OrderNumber:  strings.TrimSpace(input.OrderNumber),
		OrderStatus:  strings.TrimSpace(input.OrderStatus),
		OrderTotal:   input.OrderTotal,
		IsRead:       false,
		CreatedAt:    now,
	}

	if err := config.DB.Create(&msg).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal mengirim pesan: " + err.Error()})
		return
	}

	preview := cleanMsg
	switch msgType {
	case "image":
		preview = "[Foto] " + cleanMsg
	case "product":
		preview = "[Produk] " + strings.TrimSpace(input.ProductName)
	case "order":
		preview = "[Pesanan #" + strings.TrimSpace(input.OrderNumber) + "] " + cleanMsg
	}

	room.LastMessage = preview
	room.LastMessageAt = now
	if strings.EqualFold(input.SenderType, "buyer") {
		room.SellerUnread += 1
	} else {
		room.BuyerUnread += 1
	}
	config.DB.Save(&room)

	c.JSON(http.StatusOK, gin.H{
		"message": msg,
		"roomId":  room.ID,
		"room":    room,
	})
}

// MarkChatAsRead handles PUT /api/v1/chats/:id/read
func MarkChatAsRead(c *gin.Context) {
	roomID := c.Param("id")
	reader := c.DefaultQuery("reader", c.Query("role"))
	if reader == "" {
		reader = "seller"
	}

	var room models.ChatRoom
	if err := config.DB.Where("id = ?", roomID).First(&room).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
		return
	}

	if strings.ToLower(reader) == "seller" {
		room.SellerUnread = 0
		config.DB.Model(&models.ChatMessage{}).Where("room_id = ? AND sender_type = ?", roomID, "buyer").Update("is_read", true)
	} else {
		room.BuyerUnread = 0
		config.DB.Model(&models.ChatMessage{}).Where("room_id = ? AND sender_type = ?", roomID, "seller").Update("is_read", true)
	}

	config.DB.Save(&room)
	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"message": "Pesan telah ditandai dibaca",
		"room":    room,
	})
}
