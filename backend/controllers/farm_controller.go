package controllers

import (
	"net/http"
	"strconv"
	"strings"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
)

func resolveOptionalFarmUser(c *gin.Context) (string, bool) {
	if uid, exists := c.Get("user_id"); exists {
		if s, ok := uid.(string); ok && strings.TrimSpace(s) != "" {
			var u models.User
			if err := config.DB.Select("id", "role").Where("id = ?", s).First(&u).Error; err == nil {
				return u.ID, strings.EqualFold(strings.TrimSpace(u.Role), "admin")
			}
			return s, false
		}
	}
	authHeader := strings.TrimSpace(c.GetHeader("Authorization"))
	if !strings.HasPrefix(authHeader, "Bearer ") {
		return "", false
	}
	tokenStr := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
	if tokenStr == "" {
		return "", false
	}
	claims, err := utils.ValidateToken(tokenStr)
	if err != nil {
		return "", false
	}
	uid, _ := claims["user_id"].(string)
	uid = strings.TrimSpace(uid)
	if uid == "" {
		return "", false
	}
	var u models.User
	if err := config.DB.Select("id", "role").Where("id = ?", uid).First(&u).Error; err == nil {
		return u.ID, strings.EqualFold(strings.TrimSpace(u.Role), "admin")
	}
	return uid, false
}

type CreateFarmInput struct {
	Name          string `json:"name" binding:"required"`
	AreaSize      string `json:"area_size"`
	AreaUnit      string `json:"area_unit"`
	SoilType      int    `json:"soil_type"`
	OwnershipType string `json:"ownership_type"`
	Address       string `json:"address"`
	Status        string `json:"status"`
}

type UpdateFarmInput struct {
	Name          string `json:"name"`
	AreaSize      string `json:"area_size"`
	AreaUnit      string `json:"area_unit"`
	SoilType      int    `json:"soil_type"`
	OwnershipType string `json:"ownership_type"`
	Address       string `json:"address"`
	Status        string `json:"status"`
}

func CreateFarm(c *gin.Context) {
	userIDStr, isAdmin := resolveOptionalFarmUser(c)
	if userIDStr == "" && isAdmin {
		var defaultUser models.User
		if err := config.DB.First(&defaultUser).Error; err == nil {
			userIDStr = defaultUser.ID
		}
	}

	if userIDStr == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	var input CreateFarmInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if strings.TrimSpace(input.AreaSize) != "" {
		if areaVal, err := strconv.ParseFloat(strings.ReplaceAll(strings.TrimSpace(input.AreaSize), ",", "."), 64); err != nil || areaVal < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Luas lahan tidak boleh bernilai minus"})
			return
		}
	}

	status := input.Status
	if status == "" || strings.EqualFold(status, "active") {
		status = "published"
	}

	unit := input.AreaUnit
	if unit == "" {
		unit = "m2"
	}

	farm := models.Farm{
		UserID:        userIDStr,
		Name:          input.Name,
		AreaSize:      input.AreaSize,
		AreaUnit:      unit,
		SoilType:      input.SoilType,
		OwnershipType: input.OwnershipType,
		Address:       input.Address,
		Status:        status,
	}

	if err := config.DB.Create(&farm).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create farm"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": farm,
	})
}

func GetFarms(c *gin.Context) {
	userIDStr, isAdmin := resolveOptionalFarmUser(c)
	if !isAdmin && userIDStr == "" {
		c.JSON(http.StatusOK, gin.H{"data": []models.Farm{}})
		return
	}

	var farms []models.Farm
	query := config.DB.Model(&models.Farm{})
	if !isAdmin && userIDStr != "" {
		query = query.Where("user_id = ?", userIDStr)
	}

	if status := c.Query("filter[status][_eq]"); status != "" {
		if strings.EqualFold(status, "published") {
			query = query.Where("LOWER(status) IN (?, ?)", "published", "active")
		} else {
			query = query.Where("LOWER(status) = LOWER(?)", status)
		}
	} else if status := c.Query("status"); status != "" {
		if strings.EqualFold(status, "published") {
			query = query.Where("LOWER(status) IN (?, ?)", "published", "active")
		} else {
			query = query.Where("LOWER(status) = LOWER(?)", status)
		}
	}

	query = query.Order("date_created DESC")

	if limitStr := c.Query("limit"); limitStr != "" {
		if limit, err := strconv.Atoi(limitStr); err == nil && limit > 0 {
			query = query.Limit(limit)
		}
	}
	if offsetStr := c.Query("offset"); offsetStr != "" {
		if offset, err := strconv.Atoi(offsetStr); err == nil && offset >= 0 {
			query = query.Offset(offset)
		}
	}

	if err := query.Find(&farms).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch farms"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": farms,
	})
}

func GetFarmByID(c *gin.Context) {
	id := c.Param("id")
	var farm models.Farm
	if err := config.DB.Where("id = ?", id).First(&farm).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Farm not found"})
		return
	}
	userIDStr, isAdmin := resolveOptionalFarmUser(c)
	if !isAdmin && (userIDStr == "" || farm.UserID != userIDStr) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke lahan ini"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": farm,
	})
}

func UpdateFarm(c *gin.Context) {
	id := c.Param("id")
	var farm models.Farm
	if err := config.DB.Where("id = ?", id).First(&farm).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Farm not found"})
		return
	}
	userIDStr, isAdmin := resolveOptionalFarmUser(c)
	if !isAdmin && (userIDStr == "" || farm.UserID != userIDStr) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk mengubah lahan ini"})
		return
	}

	var input UpdateFarmInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if strings.TrimSpace(input.AreaSize) != "" {
		if areaVal, err := strconv.ParseFloat(strings.ReplaceAll(strings.TrimSpace(input.AreaSize), ",", "."), 64); err != nil || areaVal < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Luas lahan tidak boleh bernilai minus"})
			return
		}
	}

	if err := config.DB.Model(&farm).Updates(input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update farm"})
		return
	}

	config.DB.Where("id = ?", id).First(&farm)
	c.JSON(http.StatusOK, gin.H{
		"data": farm,
	})
}

func DeleteFarm(c *gin.Context) {
	id := c.Param("id")
	var farm models.Farm
	if err := config.DB.Where("id = ?", id).First(&farm).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Farm not found"})
		return
	}
	userIDStr, isAdmin := resolveOptionalFarmUser(c)
	if !isAdmin && (userIDStr == "" || farm.UserID != userIDStr) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk menghapus lahan ini"})
		return
	}

	if err := config.DB.Delete(&farm).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete farm"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Farm deleted successfully"})
}
