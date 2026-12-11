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
		path := strings.TrimSuffix(c.Request.URL.Path, "/")
		maxBodyBytes := int64(6 << 20)
		if c.Request.Method == http.MethodPost && path == "/api/v1/auth/seller/register" {
			// Allow two verification photos (KTP + NPWP) up to 5 MiB each plus form fields.
			maxBodyBytes = 12 << 20
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
		if path == "/health" || strings.HasPrefix(path, "/assets/") || strings.HasPrefix(path, "/api/v1/assets/") {
			c.Next()
			return
		}
		if c.Request.Method == http.MethodPost {
			switch path {
			case "/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/google", "/api/v1/auth/password/request", "/api/v1/auth/password/verify-otp", "/api/v1/auth/password/reset", "/api/v1/auth/forgot-password", "/api/v1/auth/verify-otp", "/api/v1/auth/reset-password", "/api/v1/auth/admin/login", "/api/v1/auth/seller/login", "/api/v1/auth/seller/register", "/api/v1/payments/midtrans/notification", "/api/v1/shipping/cost", "/api/v1/promotions/validate":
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
			for _, prefix := range []string{"/api/v1/products", "/api/v1/seller/products", "/api/v1/posts", "/items/posts", "/api/v1/items/posts", "/api/v1/communities", "/api/v1/items/communities", "/api/v1/items/commodities", "/api/v1/shipping/provinces", "/api/v1/shipping/cities", "/api/v1/promotions", "/api/v1/reviews", "/api/v1/seller/stores"} {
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
		// Allow authenticated users/sellers to access their scoped endpoints.
		if isAuthenticatedAppRoute(c.Request.Method, path) {
			c.Next()
			return
		}
		if isSellerRoute(path) {
			SellerOrAdminOnly()(c)
			return
		}
		AdminOnly()(c)
	}
}

func isSellerRoute(path string) bool {
	return matchesPathPrefix(path, []string{
		"/api/v1/seller/finance",
		"/api/v1/seller/analytics",
		"/api/v1/seller/orders",
		"/api/v1/seller/products",
		"/api/v1/seller/notifications",
		"/api/v1/seller/promotions",
		"/api/v1/seller/chats",
	})
}

func matchesPathPrefix(path string, prefixes []string) bool {
	for _, prefix := range prefixes {
		if path == prefix || strings.HasPrefix(path, prefix+"/") {
			return true
		}
	}
	return false
}

func isAuthenticatedAppRoute(method, path string) bool {
	if strings.HasPrefix(path, "/api/v1/users/") || path == "/api/v1/auth/seller/me" || path == "/api/v1/auth/seller/profile" || (method == http.MethodPost && path == "/api/v1/auth/password/change") {
		return true
	}
	if matchesPathPrefix(path, []string{
		"/api/v1/addresses",
		"/api/v1/cart",
		"/api/v1/notifications",
		"/api/v1/chats",
		"/api/v1/farms",
		"/items/farms",
		"/api/v1/items/farms",
		"/api/v1/predictions",
		"/api/v1/upload",
	}) {
		return true
	}
	if matchesPathPrefix(path, []string{
		"/api/v1/payments/midtrans/charge",
		"/api/v1/payments/midtrans/status",
		"/api/v1/payments/midtrans/qris-image",
	}) {
		return true
	}
	if path == "/api/v1/reviews" && method == http.MethodPost {
		return true
	}
	if method == http.MethodGet && (path == "/api/v1/insects/dashboard" || path == "/api/v1/insects/history") {
		return true
	}
	if matchesPathPrefix(path, []string{"/api/v1/orders"}) {
		if method == http.MethodGet || method == http.MethodPost {
			return true
		}
		if method == http.MethodPut && strings.HasSuffix(path, "/cancel") {
			return true
		}
	}
	return false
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
