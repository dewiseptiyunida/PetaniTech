package middleware

import (
	"backend-petani-tech/pkg/utils"
	"crypto/subtle"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// SecurityBoundary defaults unreviewed business handlers to administrator access.
// Public reads are explicitly listed; method checks prevent public write aliases.
func SecurityBoundary() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("Referrer-Policy", "no-referrer")
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 6<<20)
		path := strings.TrimSuffix(c.Request.URL.Path, "/")
		if path == "/health" || strings.HasPrefix(path, "/assets/") || strings.HasPrefix(path, "/api/v1/assets/") {
			c.Next()
			return
		}
		if c.Request.Method == http.MethodPost {
			if path == "/api/v1/auth/captcha/verify" {
				c.Next()
				return
			}
			switch path {
			case "/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/admin/login", "/api/v1/auth/seller/login", "/api/v1/auth/seller/register", "/api/v1/payments/midtrans/notification":
				c.Next()
				return
			case "/api/v1/insects/detect":
				key := os.Getenv("IOT_API_KEY")
				if len(key) < 32 || subtle.ConstantTimeCompare([]byte(c.GetHeader("X-Device-Key")), []byte(key)) != 1 {
					c.AbortWithStatusJSON(401, gin.H{"error": "Invalid device credentials"})
					return
				}
				c.Next()
				return
			}
		}
		if c.Request.Method == http.MethodGet {
			if path == "/api/v1/auth/captcha" || path == "/api/v1/auth/captcha/verify" {
				c.Next()
				return
			}
			for _, prefix := range []string{"/api/v1/products", "/api/v1/seller/products", "/api/v1/posts", "/items/posts", "/api/v1/items/posts", "/api/v1/communities", "/api/v1/items/communities", "/api/v1/items/commodities"} {
				if path == prefix || strings.HasPrefix(path, prefix+"/") {
					c.Next()
					return
				}
			}
		}
		parts := strings.Fields(c.GetHeader("Authorization"))
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			c.AbortWithStatusJSON(401, gin.H{"error": "Authentication required"})
			return
		}
		claims, err := utils.ValidateToken(parts[1])
		if err != nil {
			c.AbortWithStatusJSON(401, gin.H{"error": "Invalid token"})
			return
		}
		c.Set("user_id", claims["user_id"])
		// These handlers already scope records to authenticated identity.
		if strings.HasPrefix(path, "/api/v1/users/") || path == "/api/v1/auth/seller/me" || path == "/api/v1/auth/seller/profile" {
			c.Next()
			return
		}
		AdminOnly()(c)
	}
}

// LoginRateLimit bounds brute-force attempts and memory use per process.
func LoginRateLimit() gin.HandlerFunc {
	type entry struct {
		start time.Time
		count int
	}
	var mu sync.Mutex
	entries := map[string]entry{}
	return func(c *gin.Context) {
		if c.Request.Method != http.MethodPost || !strings.Contains(c.Request.URL.Path, "/auth/") {
			c.Next()
			return
		}
		mu.Lock()
		now := time.Now()
		for key, value := range entries {
			if now.Sub(value.start) >= time.Minute {
				delete(entries, key)
			}
		}
		key := c.ClientIP()
		value := entries[key]
		if value.start.IsZero() {
			value.start = now
		}
		value.count++
		blocked := value.count > 10 || (len(entries) >= 10000 && value.count == 1)
		if !blocked {
			entries[key] = value
		}
		mu.Unlock()
		if blocked {
			c.Header("Retry-After", "60")
			c.AbortWithStatusJSON(429, gin.H{"error": "Too many authentication attempts"})
			return
		}
		c.Next()
	}
}
