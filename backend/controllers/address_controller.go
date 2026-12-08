package controllers

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UserAddressInput struct {
	Label       string `json:"label"`
	IsDefault   bool   `json:"isDefault"`
	Receiver    string `json:"receiver" binding:"required"`
	Phone       string `json:"phone" binding:"required"`
	FullAddress string `json:"fullAddress" binding:"required"`
}

func syncUserDefaultLocation(tx *gorm.DB, userID string, fullAddress string, phone string) {
	updates := map[string]interface{}{
		"location": strings.TrimSpace(fullAddress),
	}
	if strings.TrimSpace(phone) != "" {
		var u models.User
		if err := tx.Where("id = ?", userID).First(&u).Error; err == nil && strings.TrimSpace(u.Phone) == "" {
			updates["phone"] = strings.TrimSpace(phone)
		}
	}
	tx.Model(&models.User{}).Where("id = ?", userID).Updates(updates)
}

// GetAddresses handles GET /api/v1/addresses
func GetAddresses(c *gin.Context) {
	userID, ok := authenticatedUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
		return
	}
	var addresses []models.UserAddress

	if err := config.DB.Where("user_id = ?", userID).
		Order("is_default DESC, created_at ASC").
		Find(&addresses).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat daftar alamat: " + err.Error()})
		return
	}

	// Jika tabel user_addresses kosong, cek apakah user sudah mengisi location di profil.
	// Jangan pernah generate alamat dummy jika profil belum punya alamat.
	if len(addresses) == 0 {
		var user models.User
		if err := config.DB.Where("id = ?", userID).First(&user).Error; err == nil {
			loc := strings.TrimSpace(user.Location)
			if loc != "" && loc != "-" {
				receiver := strings.TrimSpace(user.FirstName + " " + user.LastName)
				if receiver == "" {
					receiver = "Pembeli PetaniTech"
				}
				initial := models.UserAddress{
					ID:          fmt.Sprintf("addr-%d", time.Now().UnixNano()),
					UserID:      userID,
					Label:       "Alamat Utama",
					IsDefault:   true,
					Receiver:    receiver,
					Phone:       strings.TrimSpace(user.Phone),
					FullAddress: loc,
				}
				if err := config.DB.Create(&initial).Error; err == nil {
					addresses = append(addresses, initial)
				}
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data": addresses,
	})
}

// CreateAddress handles POST /api/v1/addresses
func CreateAddress(c *gin.Context) {
	userID, ok := authenticatedUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
		return
	}
	var input UserAddressInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Data alamat tidak lengkap: " + err.Error()})
		return
	}

	label := strings.TrimSpace(input.Label)
	if label == "" {
		label = "Rumah"
	}
	receiver := strings.TrimSpace(input.Receiver)
	phone := strings.TrimSpace(input.Phone)
	fullAddr := strings.TrimSpace(input.FullAddress)
	if receiver == "" || phone == "" || fullAddr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Nama penerima, nomor telepon, dan alamat lengkap wajib diisi"})
		return
	}

	var count int64
	config.DB.Model(&models.UserAddress{}).Where("user_id = ?", userID).Count(&count)
	isDefault := input.IsDefault || count == 0

	addr := models.UserAddress{
		ID:          fmt.Sprintf("addr-%d", time.Now().UnixNano()),
		UserID:      userID,
		Label:       label,
		IsDefault:   isDefault,
		Receiver:    receiver,
		Phone:       phone,
		FullAddress: fullAddr,
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if isDefault {
			if err := tx.Model(&models.UserAddress{}).
				Where("user_id = ?", userID).
				Update("is_default", false).Error; err != nil {
				return err
			}
		}
		if err := tx.Create(&addr).Error; err != nil {
			return err
		}
		if isDefault {
			syncUserDefaultLocation(tx, userID, fullAddr, phone)
		}
		return nil
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal menyimpan alamat: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": addr,
	})
}

// UpdateAddress handles PUT /api/v1/addresses/:id
func UpdateAddress(c *gin.Context) {
	userID, ok := authenticatedUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
		return
	}
	id := c.Param("id")

	var existing models.UserAddress
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&existing).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Alamat tidak ditemukan"})
		return
	}

	var input UserAddressInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Data alamat tidak valid: " + err.Error()})
		return
	}

	label := strings.TrimSpace(input.Label)
	if label == "" {
		label = existing.Label
	}
	receiver := strings.TrimSpace(input.Receiver)
	phone := strings.TrimSpace(input.Phone)
	fullAddr := strings.TrimSpace(input.FullAddress)
	isDefault := input.IsDefault || existing.IsDefault

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if input.IsDefault {
			if err := tx.Model(&models.UserAddress{}).
				Where("user_id = ?", userID).
				Update("is_default", false).Error; err != nil {
				return err
			}
		}
		if err := tx.Model(&existing).Updates(map[string]interface{}{
			"label":        label,
			"is_default":   isDefault,
			"receiver":     receiver,
			"phone":        phone,
			"full_address": fullAddr,
		}).Error; err != nil {
			return err
		}
		if isDefault {
			syncUserDefaultLocation(tx, userID, fullAddr, phone)
		}
		return nil
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui alamat: " + err.Error()})
		return
	}

	config.DB.Where("id = ?", id).First(&existing)
	c.JSON(http.StatusOK, gin.H{
		"data": existing,
	})
}

// DeleteAddress handles DELETE /api/v1/addresses/:id
func DeleteAddress(c *gin.Context) {
	userID, ok := authenticatedUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
		return
	}
	id := c.Param("id")

	var existing models.UserAddress
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&existing).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Alamat tidak ditemukan"})
		return
	}

	wasDefault := existing.IsDefault
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&existing).Error; err != nil {
			return err
		}
		if wasDefault {
			var next models.UserAddress
			if err := tx.Where("user_id = ?", userID).Order("created_at ASC").First(&next).Error; err == nil {
				tx.Model(&next).Update("is_default", true)
				syncUserDefaultLocation(tx, userID, next.FullAddress, next.Phone)
			} else {
				tx.Model(&models.User{}).Where("id = ?", userID).Update("location", "")
			}
		}
		return nil
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal menghapus alamat: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Alamat berhasil dihapus",
	})
}
