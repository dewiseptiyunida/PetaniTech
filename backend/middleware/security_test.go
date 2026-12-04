package middleware

import (
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"testing"
)

func TestAnonymousBusinessRoutesDenied(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for _, path := range []string{"/api/v1/cart", "/api/v1/users", "/api/v1/orders", "/items/farms", "/api/v1/upload", "/api/v1/seller/finance/withdraw"} {
		router := gin.New()
		router.Use(SecurityBoundary())
		router.Any(path, func(c *gin.Context) { c.Status(204) })
		response := httptest.NewRecorder()
		router.ServeHTTP(response, httptest.NewRequest("POST", path, nil))
		if response.Code != 401 {
			t.Errorf("%s: %d", path, response.Code)
		}
	}
}

func TestDeviceKeyFailsClosed(t *testing.T) {
	t.Setenv("IOT_API_KEY", "")
	router := gin.New()
	router.Use(SecurityBoundary())
	router.POST("/api/v1/insects/detect", func(c *gin.Context) { c.Status(204) })
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest("POST", "/api/v1/insects/detect", nil))
	if response.Code != 401 {
		t.Fatal(response.Code)
	}
}
