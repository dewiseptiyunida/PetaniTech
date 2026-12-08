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

type CommodityInput struct {
	Name     string `json:"name" binding:"required"`
	Unit     string `json:"unit"`
	Category string `json:"category"`
	Status   string `json:"status"`
}

// GetCommodities handles GET /api/v1/items/commodities and GET /items/commodities.
func GetCommodities(c *gin.Context) {
	var commodities []models.Commodity
	if err := config.DB.Order("created_at ASC, name ASC").Find(&commodities).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat komoditas"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": commodities})
}

// CreateCommodity handles POST /api/v1/admin/commodities.
func CreateCommodity(c *gin.Context) {
	var input CommodityInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	unit := strings.TrimSpace(input.Unit)
	if unit == "" {
		unit = "Kg"
	}
	category := strings.TrimSpace(input.Category)
	if category == "" {
		category = "Tanaman Pangan"
	}
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = "published"
	}

	commodity := models.Commodity{
		ID:       fmt.Sprintf("cmd-%d", time.Now().UnixNano()/1000000),
		Name:     strings.TrimSpace(input.Name),
		Unit:     unit,
		Category: category,
		Status:   status,
	}

	if err := config.DB.Create(&commodity).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan komoditas"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"message": "Komoditas berhasil dibuat", "data": commodity})
}

// UpdateCommodity handles PUT /api/v1/admin/commodities/:id.
func UpdateCommodity(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	var commodity models.Commodity
	if err := config.DB.Where("id = ?", id).First(&commodity).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Komoditas tidak ditemukan"})
		return
	}

	var input struct {
		Name     *string `json:"name"`
		Unit     *string `json:"unit"`
		Category *string `json:"category"`
		Status   *string `json:"status"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if input.Name != nil && strings.TrimSpace(*input.Name) != "" {
		commodity.Name = strings.TrimSpace(*input.Name)
	}
	if input.Unit != nil && strings.TrimSpace(*input.Unit) != "" {
		commodity.Unit = strings.TrimSpace(*input.Unit)
	}
	if input.Category != nil && strings.TrimSpace(*input.Category) != "" {
		commodity.Category = strings.TrimSpace(*input.Category)
	}
	if input.Status != nil && strings.TrimSpace(*input.Status) != "" {
		commodity.Status = strings.TrimSpace(*input.Status)
	}

	if err := config.DB.Save(&commodity).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui komoditas"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Komoditas berhasil diperbarui", "data": commodity})
}

// DeleteCommodity handles DELETE /api/v1/admin/commodities/:id.
func DeleteCommodity(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	res := config.DB.Where("id = ?", id).Delete(&models.Commodity{})
	if res.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus komoditas"})
		return
	}
	if res.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Komoditas tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Komoditas berhasil dihapus"})
}
