package controllers

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"html/template"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

type captchaChallenge struct {
	expires  time.Time
	verified bool
	checking bool
}

var captchaStore = struct {
	sync.Mutex
	items map[string]captchaChallenge
}{items: make(map[string]captchaChallenge)}
var recaptchaClient = &http.Client{Timeout: 10 * time.Second}

func GetCaptcha(c *gin.Context) {
	if os.Getenv("RECAPTCHA_SITE_KEY") == "" || os.Getenv("RECAPTCHA_SECRET_KEY") == "" {
		c.JSON(503, gin.H{"error": "Google reCAPTCHA belum dikonfigurasi"})
		return
	}
	raw := make([]byte, 24)
	if _, err := rand.Read(raw); err != nil {
		c.JSON(500, gin.H{"error": "Gagal membuat sesi CAPTCHA"})
		return
	}
	id := hex.EncodeToString(raw)
	now := time.Now()
	captchaStore.Lock()
	for key, item := range captchaStore.items {
		if !now.Before(item.expires) {
			delete(captchaStore.items, key)
		}
	}
	if len(captchaStore.items) >= 10000 {
		captchaStore.Unlock()
		c.JSON(429, gin.H{"error": "Silakan coba lagi nanti"})
		return
	}
	captchaStore.items[id] = captchaChallenge{expires: now.Add(5 * time.Minute)}
	captchaStore.Unlock()
	c.Header("Cache-Control", "no-store")
	c.JSON(200, gin.H{"id": id, "question": "Verifikasi Google reCAPTCHA", "url": "/api/v1/auth/captcha/verify?id=" + id})
}

var captchaPage = template.Must(template.New("captcha").Parse(`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Verifikasi PetaniTech</title><script src="https://www.google.com/recaptcha/api.js" async defer></script></head><body style="font-family:sans-serif;background:#edf5ef;padding:24px"><h2>Verifikasi PetaniTech</h2><p>Selesaikan verifikasi, lalu kembali ke aplikasi untuk masuk.</p><form method="post"><input type="hidden" name="id" value="{{.ID}}"><div class="g-recaptcha" data-sitekey="{{.SiteKey}}"></div><p><button type="submit" style="padding:12px">Selesaikan verifikasi</button></p></form></body></html>`))

func CaptchaPage(c *gin.Context) {
	id := c.Query("id")
	captchaStore.Lock()
	item, ok := captchaStore.items[id]
	captchaStore.Unlock()
	if !ok || !time.Now().Before(item.expires) {
		c.String(400, "Sesi CAPTCHA kedaluwarsa. Muat ulang dari aplikasi.")
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Header("Content-Type", "text/html; charset=utf-8")
	_ = captchaPage.Execute(c.Writer, struct{ ID, SiteKey string }{id, os.Getenv("RECAPTCHA_SITE_KEY")})
}

func CompleteCaptcha(c *gin.Context) {
	id, token := c.PostForm("id"), c.PostForm("g-recaptcha-response")
	captchaStore.Lock()
	item, ok := captchaStore.items[id]
	if !ok || !time.Now().Before(item.expires) || item.verified || item.checking || token == "" {
		captchaStore.Unlock()
		c.String(400, "Verifikasi tidak valid. Muat ulang CAPTCHA dari aplikasi.")
		return
	}
	item.checking = true
	captchaStore.items[id] = item
	captchaStore.Unlock()
	success := false
	defer func() {
		captchaStore.Lock()
		defer captchaStore.Unlock()
		current, exists := captchaStore.items[id]
		if exists {
			current.checking = false
			current.verified = success
			captchaStore.items[id] = current
		}
	}()
	secret := os.Getenv("RECAPTCHA_SECRET_KEY")
	if secret == "" {
		c.String(503, "Google reCAPTCHA belum dikonfigurasi")
		return
	}
	request, err := http.NewRequestWithContext(c.Request.Context(), http.MethodPost, "https://www.google.com/recaptcha/api/siteverify", strings.NewReader(url.Values{"secret": {secret}, "response": {token}, "remoteip": {c.ClientIP()}}.Encode()))
	if err != nil {
		c.String(502, "Gagal menghubungi Google. Coba lagi.")
		return
	}
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	response, err := recaptchaClient.Do(request)
	if err != nil {
		c.String(502, "Gagal menghubungi Google. Coba lagi.")
		return
	}
	defer response.Body.Close()
	var result struct {
		Success  bool   `json:"success"`
		Hostname string `json:"hostname"`
	}
	if response.StatusCode != 200 || json.NewDecoder(response.Body).Decode(&result) != nil || !result.Success {
		c.String(400, "Google menolak verifikasi. Muat ulang CAPTCHA dari aplikasi.")
		return
	}
	allowed := false
	for _, host := range strings.Split(os.Getenv("RECAPTCHA_ALLOWED_HOSTNAMES"), ",") {
		if strings.TrimSpace(host) != "" && strings.EqualFold(strings.TrimSpace(host), result.Hostname) {
			allowed = true
		}
	}
	if !allowed {
		c.String(400, "Domain reCAPTCHA tidak sesuai konfigurasi backend.")
		return
	}
	success = true
	c.Header("Cache-Control", "no-store")
	c.String(200, "Verifikasi berhasil. Kembali ke aplikasi, lalu tekan tombol Masuk.")
}

func verifyCaptcha(id, _ string) bool {
	captchaStore.Lock()
	defer captchaStore.Unlock()
	item, ok := captchaStore.items[id]
	if !ok || !item.verified || !time.Now().Before(item.expires) {
		return false
	}
	delete(captchaStore.items, id)
	return true
}

func requireCaptcha(c *gin.Context, id, answer string) bool {
	if !verifyCaptcha(id, answer) {
		message := "Selesaikan Google reCAPTCHA terlebih dahulu atau muat ulang jika kedaluwarsa."
		c.JSON(400, gin.H{"error": message, "message": message})
		return false
	}
	return true
}
