package controllers

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func isSellerChatRoute(c *gin.Context) bool {
	path := strings.TrimSuffix(c.Request.URL.Path, "/")
	return path == "/api/v1/seller/chats" || strings.HasPrefix(path, "/api/v1/seller/chats/")
}

func sellerChatRoomScope(query *gorm.DB, seller *models.Seller) *gorm.DB {
	if seller.StoreID != "" && seller.StoreID != seller.ID {
		return query.Where("(store_id = ? OR store_id = ?)", seller.ID, seller.StoreID)
	}
	return query.Where("store_id = ?", seller.ID)
}

func chatRoomScope(c *gin.Context, query *gorm.DB) (*gorm.DB, string, error) {
	if isSellerChatRoute(c) {
		seller, err := requireAuthenticatedSeller(c)
		if err != nil {
			return nil, "", err
		}
		return sellerChatRoomScope(query, seller), "seller", nil
	}

	userID, ok := authenticatedUserID(c)
	if !ok {
		return nil, "", fmt.Errorf("authentication required")
	}
	return query.Where("buyer_id = ?", userID), "buyer", nil
}

func resolveBuyerInfo(buyerID string, buyerName string, currentAvatar string) (string, string, string) {
	resolvedAvatar := currentAvatar
	resolvedID := buyerID
	resolvedName := buyerName

	if strings.Contains(resolvedAvatar, "unsplash.com") {
		resolvedAvatar = ""
	}

	var user models.User
	if strings.TrimSpace(buyerID) != "" {
		config.DB.Where("id = ?", buyerID).First(&user)
	}

	if user.ID != "" {
		resolvedID = user.ID
		uName := strings.TrimSpace(user.FirstName + " " + user.LastName)
		if uName != "" {
			resolvedName = uName
		}
		if user.Avatar != "" {
			av := user.Avatar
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

func findChatSeller(storeID, storeName string) (*models.Seller, error) {
	var seller models.Seller
	storeID = strings.TrimSpace(storeID)
	storeName = strings.TrimSpace(storeName)
	query := config.DB
	if storeID != "" {
		query = query.Where("id = ? OR store_id = ?", storeID, storeID)
	} else if storeName != "" {
		query = query.Where("LOWER(store_name) = LOWER(?) OR LOWER(name) = LOWER(?)", storeName, storeName)
	} else {
		return nil, fmt.Errorf("store id or name is required")
	}
	if err := query.First(&seller).Error; err != nil {
		return nil, err
	}
	return &seller, nil
}

func chatBuyer(c *gin.Context) (*models.User, error) {
	userID, ok := authenticatedUserID(c)
	if !ok {
		return nil, fmt.Errorf("authentication required")
	}
	var user models.User
	if err := config.DB.Where("id = ?", userID).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func currentChatSeller(c *gin.Context) (*models.Seller, error) {
	return requireAuthenticatedSeller(c)
}

// GetChatRooms handles GET /api/v1/chats and /api/v1/seller/chats
func GetChatRooms(c *gin.Context) {
	var rooms []models.ChatRoom
	query, party, err := chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
		return
	}

	if party == "buyer" {
		if storeName := strings.TrimSpace(c.Query("store_name")); storeName != "" {
			query = query.Where("LOWER(store_name) LIKE ?", "%"+strings.ToLower(storeName)+"%")
		}
		if storeID := strings.TrimSpace(c.Query("store_id")); storeID != "" {
			query = query.Where("store_id = ?", storeID)
		}
	}
	if party == "seller" {
		if buyerName := strings.TrimSpace(c.Query("buyer_name")); buyerName != "" {
			query = query.Where("LOWER(buyer_name) LIKE ?", "%"+strings.ToLower(buyerName)+"%")
		}
	}
	if search := c.Query("search"); search != "" {
		q := "%" + strings.ToLower(search) + "%"
		query = query.Where("(LOWER(store_name) LIKE ? OR LOWER(buyer_name) LIKE ? OR LOWER(last_message) LIKE ?)", q, q, q)
	}

	query = query.Order("last_message_at DESC, updated_at DESC")

	if err := query.Find(&rooms).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat daftar chat: " + err.Error()})
		return
	}

	// Dynamic enrichment: sync latest buyer & seller avatar and name from registered accounts
	c.JSON(http.StatusOK, rooms)
}

// GetChatRoomByID handles GET /api/v1/chats/:id
func GetChatRoomByID(c *gin.Context) {
	id := c.Param("id")
	var room models.ChatRoom
	query, _, err := chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
		return
	}
	if err := query.Where("id = ?", id).First(&room).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, room)
}

// GetChatMessages handles GET /api/v1/chats/:id/messages
func GetChatMessages(c *gin.Context) {
	roomID := c.Param("id")
	query, party, err := chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
		return
	}

	if roomID == "find" || roomID == "by-store" {
		var room models.ChatRoom
		if party == "buyer" {
			if storeID := strings.TrimSpace(c.Query("store_id")); storeID != "" {
				query = query.Where("store_id = ?", storeID)
			} else if storeName := strings.TrimSpace(c.Query("store_name")); storeName != "" {
				query = query.Where("LOWER(store_name) = LOWER(?)", storeName)
			}
		} else if buyerName := strings.TrimSpace(c.Query("buyer_name")); buyerName != "" {
			query = query.Where("LOWER(buyer_name) = LOWER(?)", buyerName)
		}
		if err := query.Order("last_message_at DESC").First(&room).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				c.JSON(http.StatusOK, []models.ChatMessage{})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat ruang chat"})
			return
		}
		roomID = room.ID
	} else {
		var room models.ChatRoom
		if err := query.Where("id = ?", roomID).First(&room).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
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
	RoomID      string `json:"roomId"`
	StoreName   string `json:"storeName"`
	StoreID     string `json:"storeId"`
	BuyerName   string `json:"buyerName"`
	BuyerID     string `json:"buyerId"`
	BuyerAvatar string `json:"buyerAvatar"`
	SenderType  string `json:"senderType"`
	SenderName  string `json:"senderName"`
	Message     string `json:"message" binding:"required"`
	ProductName string `json:"productName"`
}

// SendMessage handles POST /api/v1/chats/messages
func SendMessage(c *gin.Context) {
	var input SendMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Input tidak valid: " + err.Error()})
		return
	}

	cleanMsg := strings.TrimSpace(input.Message)
	if cleanMsg == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Pesan tidak boleh kosong"})
		return
	}

	now := time.Now()
	var room models.ChatRoom
	party := "buyer"
	senderName := ""
	var roomQuery *gorm.DB
	var buyer *models.User
	var seller *models.Seller

	if isSellerChatRoute(c) {
		var err error
		seller, err = currentChatSeller(c)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
			return
		}
		party = "seller"
		senderName = strings.TrimSpace(seller.StoreName)
		if senderName == "" {
			senderName = seller.Name
		}
		if input.RoomID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"message": "Room ID diperlukan"})
			return
		}
		roomQuery, _, err = chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
			return
		}
		if err := roomQuery.Where("id = ?", input.RoomID).First(&room).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
			return
		}
	} else {
		var err error
		buyer, err = chatBuyer(c)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
			return
		}
		senderName = strings.TrimSpace(buyer.FirstName + " " + buyer.LastName)
		if senderName == "" {
			senderName = buyer.Email
		}

		if input.RoomID != "" {
			roomQuery, _, err = chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
			if err != nil {
				c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
				return
			}
			if err := roomQuery.Where("id = ?", input.RoomID).First(&room).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
				return
			}
		}

		if input.RoomID == "" {
			seller, err = findChatSeller(input.StoreID, input.StoreName)
		} else {
			seller, err = findChatSeller(room.StoreID, room.StoreName)
		}
		if err != nil {
			c.JSON(http.StatusNotFound, gin.H{"message": "Toko tidak ditemukan"})
			return
		}

		if input.RoomID == "" {
			roomQuery, _, err = chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
			if err != nil {
				c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
				return
			}
			err = sellerChatRoomScope(roomQuery, seller).
				Order("last_message_at DESC").First(&room).Error
			if errors.Is(err, gorm.ErrRecordNotFound) {
				storeName := strings.TrimSpace(seller.StoreName)
				if storeName == "" {
					storeName = seller.Name
				}
				room = models.ChatRoom{
					ID:          fmt.Sprintf("room-%d", now.UnixNano()),
					StoreName:   storeName,
					StoreID:     seller.ID,
					StoreAvatar: seller.Avatar,
					BuyerName:   senderName,
					BuyerID:     buyer.ID,
					BuyerAvatar: buyer.Avatar,
				}
				if err := config.DB.Create(&room).Error; err != nil {
					c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal membuat ruang obrolan"})
					return
				}
			} else if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat ruang obrolan"})
				return
			}
		}
	}

	msg := models.ChatMessage{
		ID:          fmt.Sprintf("msg-%d", now.UnixNano()),
		RoomID:      room.ID,
		SenderType:  party,
		SenderName:  senderName,
		Message:     cleanMsg,
		ProductName: input.ProductName,
		IsRead:      false,
		CreatedAt:   now,
	}

	if err := config.DB.Create(&msg).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal mengirim pesan: " + err.Error()})
		return
	}

	// 5. Update ChatRoom metadata
	room.LastMessage = cleanMsg
	room.LastMessageAt = now
	if party == "buyer" {
		room.SellerUnread += 1
	} else {
		room.BuyerUnread += 1
	}
	if err := config.DB.Save(&room).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui ruang obrolan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": msg,
		"roomId":  room.ID,
		"room":    room,
	})
}

// MarkChatAsRead handles PUT /api/v1/chats/:id/read
func MarkChatAsRead(c *gin.Context) {
	roomID := c.Param("id")
	var room models.ChatRoom
	query, party, err := chatRoomScope(c, config.DB.Model(&models.ChatRoom{}))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Authentication required"})
		return
	}
	if err := query.Where("id = ?", roomID).First(&room).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Chat room tidak ditemukan"})
		return
	}

	if party == "seller" {
		room.SellerUnread = 0
		if err := config.DB.Model(&models.ChatMessage{}).Where("room_id = ? AND sender_type = ?", roomID, "buyer").Update("is_read", true).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui pesan"})
			return
		}
	} else {
		room.BuyerUnread = 0
		if err := config.DB.Model(&models.ChatMessage{}).Where("room_id = ? AND sender_type = ?", roomID, "seller").Update("is_read", true).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui pesan"})
			return
		}
	}

	if err := config.DB.Save(&room).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui ruang obrolan"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"message": "Pesan telah ditandai dibaca",
		"room":    room,
	})
}
