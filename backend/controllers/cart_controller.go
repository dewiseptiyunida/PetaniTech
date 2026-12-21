package controllers

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func resolveCartUserID(c *gin.Context) string {
	authHeader := c.GetHeader("Authorization")
	if authHeader != "" {
		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) == 2 && strings.EqualFold(parts[0], "Bearer") {
			tok := strings.TrimSpace(parts[1])
			if tok != "" && tok != "null" && tok != "undefined" {
				if claims, err := utils.ValidateToken(tok); err == nil {
					if uid, ok := claims["user_id"].(string); ok && strings.TrimSpace(uid) != "" {
						return strings.TrimSpace(uid)
					}
				}
			}
		}
	}

	if qid := strings.TrimSpace(c.Query("user_id")); qid != "" {
		return qid
	}

	var buyer models.User
	if err := config.DB.Where("email = ?", "dewiseptiyunida@gmail.com").First(&buyer).Error; err == nil && buyer.ID != "" {
		return buyer.ID
	}
	if err := config.DB.Where("role != ?", "admin").First(&buyer).Error; err == nil && buyer.ID != "" {
		return buyer.ID
	}

	return "default_buyer"
}

type CartItemInput struct {
	ProductID     string `json:"productId"`
	Name          string `json:"name" binding:"required"`
	Category      string `json:"category"`
	Price         int    `json:"price"`
	IconCodePoint int    `json:"iconCodePoint"`
	ShopName      string `json:"shopName"`
	Variant       string `json:"variant"`
	Image         string `json:"image"`
	Quantity      int    `json:"quantity"`
	Stock         int    `json:"stock"`
	IsSelected    bool   `json:"isSelected"`
}

type SyncCartInput struct {
	Items []CartItemInput `json:"items"`
}

// GetCart handles GET /api/v1/cart
func GetCart(c *gin.Context) {
	userID := resolveCartUserID(c)
	var items []models.CartItem

	if err := config.DB.Where("user_id = ?", userID).
		Order("sort_order ASC, created_at ASC").
		Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat keranjang: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": items,
	})
}

// SyncCart handles PUT /api/v1/cart
func SyncCart(c *gin.Context) {
	userID := resolveCartUserID(c)
	var input SyncCartInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Format keranjang tidak valid: " + err.Error()})
		return
	}

	now := time.Now()
	newItems := make([]models.CartItem, 0, len(input.Items))

	for i, item := range input.Items {
		qty := item.Quantity
		if qty < 1 {
			qty = 1
		}
		stock := item.Stock
		if item.ProductID != "" {
			var prod models.SellerProduct
			if err := config.DB.Select("stock").Where("id = ?", item.ProductID).First(&prod).Error; err == nil {
				stock = prod.Stock
				if prod.Stock > 0 && qty > prod.Stock {
					qty = prod.Stock
				}
			}
		}
		shopName := item.ShopName
		if shopName == "" {
			shopName = "Tani Makmur Official Store"
		}
		cat := item.Category
		if cat == "" {
			cat = "Produk"
		}

		newItems = append(newItems, models.CartItem{
			ID:            fmt.Sprintf("cart-%d-%d", now.UnixNano(), i),
			UserID:        userID,
			ProductID:     item.ProductID,
			Name:          item.Name,
			Category:      cat,
			Price:         item.Price,
			IconCodePoint: item.IconCodePoint,
			ShopName:      shopName,
			Variant:       item.Variant,
			Image:         item.Image,
			Quantity:      qty,
			Stock:         stock,
			IsSelected:    item.IsSelected,
			SortOrder:     i,
		})
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ?", userID).Delete(&models.CartItem{}).Error; err != nil {
			return err
		}
		if len(newItems) > 0 {
			if err := tx.Create(&newItems).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal menyimpan keranjang: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": newItems,
	})
}

// ClearCart handles DELETE /api/v1/cart
func ClearCart(c *gin.Context) {
	userID := resolveCartUserID(c)
	if err := config.DB.Where("user_id = ?", userID).Delete(&models.CartItem{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal mengosongkan keranjang: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Keranjang berhasil dikosongkan",
		"data":    []models.CartItem{},
	})
}
