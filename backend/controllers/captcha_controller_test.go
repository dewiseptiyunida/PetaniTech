package controllers

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type captchaTransport func(*http.Request) (*http.Response, error)

func (f captchaTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestGoogleVerification(t *testing.T) {
	t.Setenv("RECAPTCHA_SECRET_KEY", "test-secret")
	t.Setenv("RECAPTCHA_ALLOWED_HOSTNAMES", "localhost")
	old := recaptchaClient
	defer func() { recaptchaClient = old }()
	for _, tc := range []struct {
		name, body string
		want       int
	}{
		{"accepted", `{"success":true,"hostname":"localhost"}`, 200},
		{"rejected", `{"success":false}`, 400},
		{"wrong-host", `{"success":true,"hostname":"other.example"}`, 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			recaptchaClient = &http.Client{Transport: captchaTransport(func(r *http.Request) (*http.Response, error) {
				if r.URL.String() != "https://www.google.com/recaptcha/api/siteverify" {
					t.Fatal("wrong verification endpoint")
				}
				if err := r.ParseForm(); err != nil {
					t.Fatal(err)
				}
				if r.Form.Get("secret") != "test-secret" || r.Form.Get("response") != "google-token" {
					t.Fatal("missing Google credentials/token")
				}
				response := httptest.NewRecorder()
				response.WriteString(tc.body)
				return response.Result(), nil
			})}
			captchaStore.Lock()
			captchaStore.items[tc.name] = captchaChallenge{expires: time.Now().Add(time.Minute)}
			captchaStore.Unlock()
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = httptest.NewRequest("POST", "/api/v1/auth/captcha/verify", strings.NewReader("id="+tc.name+"&g-recaptcha-response=google-token"))
			c.Request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
			CompleteCaptcha(c)
			if w.Code != tc.want {
				t.Fatalf("status %d: %s", w.Code, w.Body.String())
			}
			if got := verifyCaptcha(tc.name, ""); got != (tc.want == 200) {
				t.Fatalf("verified=%v", got)
			}
		})
	}
}

func TestVerifiedCaptchaSession(t *testing.T) {
	for _, tc := range []struct {
		name     string
		verified bool
		expires  time.Time
		want     bool
	}{
		{"verified", true, time.Now().Add(time.Minute), true},
		{"pending", false, time.Now().Add(time.Minute), false},
		{"expired", true, time.Now().Add(-time.Minute), false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			captchaStore.Lock()
			captchaStore.items[tc.name] = captchaChallenge{expires: tc.expires, verified: tc.verified}
			captchaStore.Unlock()
			defer func() { captchaStore.Lock(); delete(captchaStore.items, tc.name); captchaStore.Unlock() }()
			if got := verifyCaptcha(tc.name, ""); got != tc.want {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
			if verifyCaptcha(tc.name, "") {
				t.Fatal("replay accepted")
			}
		})
	}
	if verifyCaptcha("missing", "") {
		t.Fatal("missing session accepted")
	}
}
