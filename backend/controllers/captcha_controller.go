package controllers

import (
	"encoding/json"
	"github.com/gin-gonic/gin"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

var recaptchaClient = &http.Client{Timeout: 10 * time.Second}

func requireAdminCaptcha(c *gin.Context, token string) bool {
	secret := os.Getenv("RECAPTCHA_SECRET_KEY")
	if secret == "" || strings.TrimSpace(os.Getenv("RECAPTCHA_ALLOWED_HOSTNAMES")) == "" {
		c.JSON(503, gin.H{"error": "Google reCAPTCHA admin belum dikonfigurasi"})
		return false
	}
	if strings.TrimSpace(token) == "" {
		c.JSON(400, gin.H{"error": "Selesaikan Google reCAPTCHA terlebih dahulu"})
		return false
	}
	request, err := http.NewRequestWithContext(c.Request.Context(), http.MethodPost,
		"https://www.google.com/recaptcha/api/siteverify",
		strings.NewReader(url.Values{"secret": {secret}, "response": {token}, "remoteip": {c.ClientIP()}}.Encode()))
	if err != nil {
		c.JSON(502, gin.H{"error": "Gagal menghubungi Google reCAPTCHA"})
		return false
	}
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	response, err := recaptchaClient.Do(request)
	if err != nil {
		c.JSON(502, gin.H{"error": "Gagal menghubungi Google reCAPTCHA. Coba lagi."})
		return false
	}
	defer response.Body.Close()
	var result struct {
		Success  bool   `json:"success"`
		Hostname string `json:"hostname"`
	}
	if response.StatusCode != 200 || json.NewDecoder(response.Body).Decode(&result) != nil {
		c.JSON(502, gin.H{"error": "Respons Google reCAPTCHA tidak valid"})
		return false
	}
	if result.Success {
		for _, host := range strings.Split(os.Getenv("RECAPTCHA_ALLOWED_HOSTNAMES"), ",") {
			if strings.TrimSpace(host) != "" && strings.EqualFold(strings.TrimSpace(host), result.Hostname) {
				return true
			}
		}
	}
	c.JSON(400, gin.H{"error": "Google reCAPTCHA gagal atau kedaluwarsa. Silakan verifikasi ulang."})
	return false
}
