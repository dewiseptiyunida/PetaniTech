package controllers

import (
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
