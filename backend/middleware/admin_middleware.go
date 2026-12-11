package middleware

import (
	"net/http"
	"strings"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
)

// AdminOnly ensures the authenticated user exists, has role "admin", and is not suspended.
func AdminOnly() gin.HandlerFunc {
	return func(c *gin.Context) {
		userIDVal, exists := c.Get("user_id")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Administrator"})
			c.Abort()
			return
		}

		userID, ok := userIDVal.(string)
		if !ok || strings.TrimSpace(userID) == "" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Administrator"})
			c.Abort()
			return
		}

		var user models.User
		if err := config.DB.Where("id = ?", userID).First(&user).Error; err != nil {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Administrator"})
			c.Abort()
			return
		}

		if strings.ToLower(strings.TrimSpace(user.Role)) != "admin" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Administrator"})
			c.Abort()
			return
		}

		if strings.ToLower(strings.TrimSpace(user.Status)) == "suspended" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: akun Administrator sedang ditangguhkan"})
			c.Abort()
			return
		}

		c.Set("admin_user", user)
		c.Next()
	}
}

// SellerOrAdminOnly ensures the authenticated identity is an active seller or admin.
func SellerOrAdminOnly() gin.HandlerFunc {
	return func(c *gin.Context) {
		userIDVal, exists := c.Get("user_id")
		userID, ok := userIDVal.(string)
		if !exists || !ok || strings.TrimSpace(userID) == "" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: khusus Seller atau Administrator"})
			c.Abort()
			return
		}

		var seller models.Seller
		if err := config.DB.Where("id = ?", userID).First(&seller).Error; err == nil {
			statusLower := strings.ToLower(strings.TrimSpace(seller.Status))
			if statusLower == "suspended" || statusLower == "akun ditangguhkan" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Akses ditolak: akun Seller sedang ditangguhkan"})
				c.Abort()
				return
			}
			c.Set("seller_user", seller)
			c.Next()
			return
		}

		AdminOnly()(c)
	}
}
