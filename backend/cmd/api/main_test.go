package main

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func TestCORSAllowedOrigins(t *testing.T) {
	origMode := gin.Mode()
	t.Cleanup(func() { gin.SetMode(origMode) })

	configured := parseAllowedOrigins("http://localhost:3000, http://localhost:5000")

	gin.SetMode(gin.DebugMode)
	debugCases := []struct {
		origin string
		want   bool
	}{
		{"http://localhost:3000", true},
		{"http://localhost:51583", true},
		{"http://127.0.0.1:8081", true},
		{"http://[::1]:51583", true},
		{"http://localhost.evil.com:51583", false},
		{"https://evil.com", false},
		{"ftp://localhost:51583", false},
		{"", false},
	}

	for _, tc := range debugCases {
		if got := isAllowedCORSOrigin(tc.origin, configured); got != tc.want {
			t.Errorf("debug isAllowedCORSOrigin(%q) = %v, want %v", tc.origin, got, tc.want)
		}
	}

	// Verify Gin CORS middleware accepts preflight for random Flutter Web port.
	r := gin.New()
	r.Use(cors.New(buildCORSConfig(configured)))
	r.POST("/api/v1/auth/login", func(c *gin.Context) { c.Status(http.StatusOK) })

	req := httptest.NewRequest(http.MethodOptions, "/api/v1/auth/login", nil)
	req.Header.Set("Origin", "http://localhost:51583")
	req.Header.Set("Access-Control-Request-Method", "POST")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Fatalf("preflight status = %d, want %d", rec.Code, http.StatusNoContent)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:51583" {
		t.Fatalf("Access-Control-Allow-Origin = %q, want %q", got, "http://localhost:51583")
	}

	// Release mode should only allow explicitly configured origins.
	gin.SetMode(gin.ReleaseMode)
	if !isAllowedCORSOrigin("http://localhost:5000", configured) {
		t.Errorf("release mode should allow configured origin")
	}
	if isAllowedCORSOrigin("http://localhost:51583", configured) {
		t.Errorf("release mode should block unconfigured loopback port")
	}
}
