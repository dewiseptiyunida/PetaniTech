package controllers

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"image"
	"image/color"
	"image/png"
	"math/big"
	"net/http"
	"sort"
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
	a, errA := rand.Int(rand.Reader, big.NewInt(3))
	_, errID := rand.Read(idBytes)
	if errA != nil || errID != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat CAPTCHA"})
		return
	}
	id := hex.EncodeToString(idBytes)
	target := int(a.Int64())
	labels := []string{"apel", "jeruk", "semangka"}
	tiles := make([]gin.H, 9)
	answers := []string{}
	// Guarantee at least one matching tile and one distractor.
	forced, err := rand.Int(rand.Reader, big.NewInt(9))
	if err != nil {
		c.JSON(500, gin.H{"error": "Gagal membuat CAPTCHA"})
		return
	}
	for i := range tiles {
		kind, err := rand.Int(rand.Reader, big.NewInt(3))
		if err != nil {
			c.JSON(500, gin.H{"error": "Gagal membuat CAPTCHA"})
			return
		}
		k := int(kind.Int64())
		if i == int(forced.Int64()) {
			k = target
		}
		if i == (int(forced.Int64())+1)%9 {
			k = (target + 1) % 3
		}
		tileBytes := make([]byte, 12)
		if _, err := rand.Read(tileBytes); err != nil {
			c.JSON(500, gin.H{"error": "Gagal membuat CAPTCHA"})
			return
		}
		tileID := hex.EncodeToString(tileBytes)
		tiles[i] = gin.H{"id": tileID, "image": fruitImage(k, i)}
		if k == target {
			answers = append(answers, tileID)
		}
	}
	sort.Strings(answers)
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
	captchaStore.items[id] = captchaChallenge{strings.Join(answers, ","), now.Add(5 * time.Minute)}
	captchaStore.Unlock()
	c.Header("Cache-Control", "no-store")
	c.JSON(http.StatusOK, gin.H{"id": id, "question": "Pilih semua gambar " + labels[target], "tiles": tiles})
}

// Render local illustrations, without external image services or category metadata.
func fruitImage(kind, variation int) string {
	img := image.NewRGBA(image.Rect(0, 0, 120, 120))
	cx, cy := 57+variation%7, 62+variation%5
	for y := 0; y < 120; y++ {
		for x := 0; x < 120; x++ {
			pixel := color.RGBA{238, 243, 230, 255}
			dx, dy := x-cx, y-cy
			if dx*dx+dy*dy < 36*36 {
				switch kind {
				case 0:
					pixel = color.RGBA{205, 48, 52, 255}
				case 1:
					pixel = color.RGBA{244, 151, 30, 255}
				case 2:
					pixel = color.RGBA{49, 133, 67, 255}
					if (x+variation)%17 < 5 {
						pixel = color.RGBA{24, 88, 47, 255}
					}
				}
				if kind == 1 && (x*13+y*7)%29 == 0 {
					pixel = color.RGBA{222, 123, 17, 255}
				}
			}
			if kind != 2 && x >= cx-2 && x <= cx+2 && y > cy-47 && y < cy-30 {
				pixel = color.RGBA{100, 66, 35, 255}
			}
			if kind != 2 && (dx-12)*(dx-12)*3+(dy+39)*(dy+39)*10 < 280 {
				pixel = color.RGBA{48, 132, 60, 255}
			}
			img.SetRGBA(x, y, pixel)
		}
	}
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes())
}

func verifyCaptcha(id, answer string) bool {
	captchaStore.Lock()
	challenge, exists := captchaStore.items[id]
	delete(captchaStore.items, id)
	captchaStore.Unlock()
	parts := strings.Split(strings.TrimSpace(answer), ",")
	for i := range parts {
		parts[i] = strings.TrimSpace(parts[i])
	}
	sort.Strings(parts)
	return exists && time.Now().Before(challenge.expires) && strings.Join(parts, ",") == challenge.answer
}

func requireCaptcha(c *gin.Context, id, answer string) bool {
	if !verifyCaptcha(id, answer) {
		message := "CAPTCHA salah atau kedaluwarsa. Muat ulang CAPTCHA dan coba lagi."
		c.JSON(http.StatusBadRequest, gin.H{"error": message, "message": message})
		return false
	}
	return true
}
