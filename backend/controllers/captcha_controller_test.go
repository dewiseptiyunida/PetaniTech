package controllers

import (
	"encoding/json"
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestVerifyCaptcha(t *testing.T) {
	for _, tc := range []struct {
		name    string
		answer  string
		expires time.Time
		want    bool
	}{
		{"correct", " 12 ", time.Now().Add(time.Minute), true},
		{"wrong", "13", time.Now().Add(time.Minute), false},
		{"expired", "12", time.Now().Add(-time.Minute), false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			captchaStore.Lock()
			captchaStore.items[tc.name] = captchaChallenge{"12", tc.expires}
			captchaStore.Unlock()
			if got := verifyCaptcha(tc.name, tc.answer); got != tc.want {
				t.Fatalf("verifyCaptcha = %v, want %v", got, tc.want)
			}
			if verifyCaptcha(tc.name, "12") {
				t.Fatal("CAPTCHA must be consumed after every attempt")
			}
		})
	}
	if verifyCaptcha("missing", "12") {
		t.Fatal("unknown CAPTCHA accepted")
	}
}

func TestImageCaptchaChallenge(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	GetCaptcha(c)
	var response struct {
		ID       string `json:"id"`
		Question string `json:"question"`
		Tiles    []struct {
			ID    string `json:"id"`
			Image string `json:"image"`
		} `json:"tiles"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	if w.Code != 200 || len(response.Tiles) != 9 || response.Question == "" {
		t.Fatalf("invalid challenge: %s", w.Body.String())
	}
	captchaStore.Lock()
	answer := captchaStore.items[response.ID].answer
	captchaStore.Unlock()
	count := len(strings.Split(answer, ","))
	if count < 1 || count > 8 {
		t.Fatalf("invalid matching count: %d", count)
	}
	for _, tile := range response.Tiles {
		if tile.ID == "" || !strings.HasPrefix(tile.Image, "data:image/png;base64,") {
			t.Fatal("invalid tile")
		}
	}
	parts := strings.Split(answer, ",")
	for i, j := 0, len(parts)-1; i < j; i, j = i+1, j-1 {
		parts[i], parts[j] = parts[j], parts[i]
	}
	if !verifyCaptcha(response.ID, strings.Join(parts, ",")) {
		t.Fatal("correct selection rejected")
	}
	if verifyCaptcha(response.ID, answer) {
		t.Fatal("replayed selection accepted")
	}
}
