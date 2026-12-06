package controllers

import (
	"crypto/rand"
	"encoding/hex"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type captchaChallenge struct {
	answer  string
	expires time.Time
}

var captchaStore = struct {
	sync.Mutex
	items map[string]captchaChallenge
}{items: make(map[string]captchaChallenge)}

func GetCaptcha(c *gin.Context) {
	idBytes := make([]byte, 24)
	a, errA := rand.Int(rand.Reader, big.NewInt(20))
	b, errB := rand.Int(rand.Reader, big.NewInt(20))
	_, errID := rand.Read(idBytes)
	if errA != nil || errB != nil || errID != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat CAPTCHA"})
		return
	}
	id := hex.EncodeToString(idBytes)
	x, y := a.Int64()+1, b.Int64()+1
	now := time.Now()
	captchaStore.Lock()
	for key, challenge := range captchaStore.items {
		if !now.Before(challenge.expires) {
			delete(captchaStore.items, key)
		}
	}
	if len(captchaStore.items) >= 10000 {
		captchaStore.Unlock()
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "Silakan coba CAPTCHA lagi nanti"})
		return
	}
	captchaStore.items[id] = captchaChallenge{strconv.FormatInt(x+y, 10), now.Add(5 * time.Minute)}
	captchaStore.Unlock()
	c.Header("Cache-Control", "no-store")
	c.JSON(http.StatusOK, gin.H{"id": id, "question": strconv.FormatInt(x, 10) + " + " + strconv.FormatInt(y, 10) + " = ?"})
}

func verifyCaptcha(id, answer string) bool {
	captchaStore.Lock()
	challenge, exists := captchaStore.items[id]
	delete(captchaStore.items, id)
	captchaStore.Unlock()
	return exists && time.Now().Before(challenge.expires) && strings.TrimSpace(answer) == challenge.answer
}

func requireCaptcha(c *gin.Context, id, answer string) bool {
	if !verifyCaptcha(id, answer) {
		message := "CAPTCHA salah atau kedaluwarsa. Muat ulang CAPTCHA dan coba lagi."
		c.JSON(http.StatusBadRequest, gin.H{"error": message, "message": message})
		return false
	}
	return true
}
