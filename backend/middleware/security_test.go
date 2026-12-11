package middleware

import (
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestAnonymousBusinessRoutesDenied(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for _, path := range []string{"/api/v1/cart", "/api/v1/addresses", "/api/v1/users", "/api/v1/orders", "/items/farms", "/api/v1/upload", "/api/v1/seller/finance/withdraw"} {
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

func TestPublicShippingRoutesAccessible(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(SecurityBoundary())
	router.GET("/api/v1/shipping/provinces", func(c *gin.Context) { c.Status(200) })
	router.GET("/api/v1/shipping/cities", func(c *gin.Context) { c.Status(200) })
	router.POST("/api/v1/shipping/cost", func(c *gin.Context) { c.Status(200) })

	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/v1/shipping/provinces"},
		{http.MethodGet, "/api/v1/shipping/cities?province_id=9"},
		{http.MethodPost, "/api/v1/shipping/cost"},
	} {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.path, nil))
		if rec.Code != 200 {
			t.Errorf("%s %s = %d, want 200", tc.method, tc.path, rec.Code)
		}
	}
}

func TestGoogleLoginIsPublic(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(SecurityBoundary())
	router.POST("/api/v1/auth/google", func(c *gin.Context) { c.Status(204) })

	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/v1/auth/google", nil))
	if response.Code != http.StatusNoContent {
		t.Fatalf("Google login status = %d, want %d", response.Code, http.StatusNoContent)
	}
}

func TestPasswordResetRoutesPublicAndChangeProtected(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(SecurityBoundary())
	router.POST("/api/v1/auth/password/request", func(c *gin.Context) { c.Status(204) })
	router.POST("/api/v1/auth/password/verify-otp", func(c *gin.Context) { c.Status(204) })
	router.POST("/api/v1/auth/password/reset", func(c *gin.Context) { c.Status(204) })
	router.POST("/api/v1/auth/forgot-password", func(c *gin.Context) { c.Status(204) })
	router.POST("/api/v1/auth/verify-otp", func(c *gin.Context) { c.Status(204) })
	router.POST("/api/v1/auth/reset-password", func(c *gin.Context) { c.Status(204) })
	router.POST("/api/v1/auth/password/change", func(c *gin.Context) { c.Status(204) })

	for _, path := range []string{
		"/api/v1/auth/password/request",
		"/api/v1/auth/password/verify-otp",
		"/api/v1/auth/password/reset",
		"/api/v1/auth/forgot-password",
		"/api/v1/auth/verify-otp",
		"/api/v1/auth/reset-password",
	} {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, path, nil))
		if rec.Code != http.StatusNoContent {
			t.Fatalf("%s status = %d, want %d", path, rec.Code, http.StatusNoContent)
		}
	}

	changeRec := httptest.NewRecorder()
	router.ServeHTTP(changeRec, httptest.NewRequest(http.MethodPost, "/api/v1/auth/password/change", nil))
	if changeRec.Code != http.StatusUnauthorized {
		t.Fatalf("/api/v1/auth/password/change status = %d, want %d", changeRec.Code, http.StatusUnauthorized)
	}

	t.Setenv("JWT_SECRET", "0123456789abcdef0123456789abcdef")
	tok, err := utils.GenerateToken("user-123")
	if err != nil {
		t.Fatal(err)
	}
	authedReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/password/change", nil)
	authedReq.Header.Set("Authorization", "Bearer "+tok)
	authedRec := httptest.NewRecorder()
	router.ServeHTTP(authedRec, authedReq)
	if authedRec.Code != http.StatusNoContent {
		t.Fatalf("authenticated /api/v1/auth/password/change status = %d, want %d", authedRec.Code, http.StatusNoContent)
	}
}

func TestAuthenticatedUserAllowedScopedRoutes(t *testing.T) {
	t.Setenv("JWT_SECRET", "0123456789abcdef0123456789abcdef")
	tok, err := utils.GenerateToken("user-123")
	if err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(SecurityBoundary())
	router.POST("/api/v1/addresses", func(c *gin.Context) { c.Status(201) })
	router.GET("/api/v1/addresses", func(c *gin.Context) { c.Status(200) })
	router.POST("/api/v1/orders", func(c *gin.Context) { c.Status(201) })
	router.PUT("/api/v1/cart", func(c *gin.Context) { c.Status(200) })
	router.GET("/api/v1/insects/dashboard", func(c *gin.Context) { c.Status(200) })
	router.GET("/api/v1/insects/history", func(c *gin.Context) { c.Status(200) })

	for _, tc := range []struct {
		method string
		path   string
		want   int
	}{
		{http.MethodPost, "/api/v1/addresses", 201},
		{http.MethodGet, "/api/v1/addresses", 200},
		{http.MethodPost, "/api/v1/orders", 201},
		{http.MethodPut, "/api/v1/cart", 200},
		{http.MethodGet, "/api/v1/insects/dashboard", 200},
		{http.MethodGet, "/api/v1/insects/history", 200},
	} {
		req := httptest.NewRequest(tc.method, tc.path, nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != tc.want {
			t.Errorf("%s %s = %d, want %d", tc.method, tc.path, rec.Code, tc.want)
		}
	}
}

func TestSellerRouteMatcher(t *testing.T) {
	for _, p := range []string{
		"/api/v1/seller/finance/summary",
		"/api/v1/seller/finance/transactions",
		"/api/v1/seller/finance/withdraw",
		"/api/v1/seller/analytics",
		"/api/v1/seller/orders",
		"/api/v1/seller/notifications",
		"/api/v1/seller/promotions",
		"/api/v1/seller/chats",
	} {
		if !isSellerRoute(p) {
			t.Errorf("expected isSellerRoute(%q) = true", p)
		}
	}
	if isSellerRoute("/api/v1/admin/sellers") {
		t.Errorf("expected isSellerRoute(/api/v1/admin/sellers) = false")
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
