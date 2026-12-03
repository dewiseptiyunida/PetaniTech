package controllers

import (
	"fmt"
	"net/http"
	"strings"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UpdateUserRoleInput struct {
	Role string `json:"role" binding:"required"`
}

type UpdateUserStatusInput struct {
	Status string `json:"status" binding:"required"`
}

func getCurrentAdminID(c *gin.Context) string {
	if val, exists := c.Get("user_id"); exists {
		return strings.TrimSpace(fmt.Sprintf("%v", val))
	}
	return ""
}

// UpdateUserRole handles PUT /api/v1/admin/users/:id/role.
func UpdateUserRole(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	var input UpdateUserRoleInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	role := strings.ToLower(strings.TrimSpace(input.Role))
	if role != "user" && role != "seller" && role != "admin" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Role tidak valid. Gunakan 'user', 'seller', atau 'admin'"})
		return
	}

	var user models.User
	if err := config.DB.Where("id = ?", id).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	if user.ID == getCurrentAdminID(c) && role != "admin" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak dapat menurunkan role akun Administrator yang sedang aktif"})
		return
	}

	if err := config.DB.Model(&user).Update("role", role).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengubah role pengguna"})
		return
	}

	user.Role = role
	c.JSON(http.StatusOK, gin.H{"message": "Role pengguna diperbarui", "data": user})
}

// UpdateUserStatus handles PUT /api/v1/admin/users/:id/status.
func UpdateUserStatus(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	var input UpdateUserStatusInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	status := strings.ToLower(strings.TrimSpace(input.Status))
	if status != "active" && status != "suspended" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid. Gunakan 'active' atau 'suspended'"})
		return
	}

	var user models.User
	if err := config.DB.Where("id = ?", id).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	if user.ID == getCurrentAdminID(c) && status == "suspended" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak dapat memblokir akun Administrator yang sedang aktif"})
		return
	}

	if err := config.DB.Model(&user).Update("status", status).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengubah status pengguna"})
		return
	}

	user.Status = status
	c.JSON(http.StatusOK, gin.H{"message": "Status pengguna diperbarui", "data": user})
}

// DeleteUser handles DELETE /api/v1/admin/users/:id.
func DeleteUser(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	var user models.User
	if err := config.DB.Where("id = ?", id).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	if user.ID == getCurrentAdminID(c) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak dapat menghapus akun Administrator yang sedang aktif"})
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ?", user.ID).Delete(&models.DiseasePrediction{}).Error; err != nil {
			return err
		}
		if err := tx.Where("user_id = ?", user.ID).Delete(&models.Farm{}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.Post{}).Where("user_created_id = ?", user.ID).Update("user_created_id", nil).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.Post{}).Where("user_updated_id = ?", user.ID).Update("user_updated_id", nil).Error; err != nil {
			return err
		}
		return tx.Delete(&user).Error
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus pengguna"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Pengguna berhasil dihapus"})
}
