package controllers

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"net/http/httptest"
	"testing"
)

type captchaTransport func(*http.Request) (*http.Response, error)

func (f captchaTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestAdminGoogleVerification(t *testing.T) {
	t.Setenv("RECAPTCHA_SECRET_KEY", "test-secret")
	t.Setenv("RECAPTCHA_ALLOWED_HOSTNAMES", "localhost")
	old := recaptchaClient
	defer func() { recaptchaClient = old }()
	for _, tc := range []struct {
		name, body, token string
		want              int
	}{
		{"accepted", `{"success":true,"hostname":"localhost"}`, "google-token", 200},
		{"rejected", `{"success":false}`, "google-token", 400},
		{"wrong-host", `{"success":true,"hostname":"other.example"}`, "google-token", 400},
		{"missing-token", "", "", 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			recaptchaClient = &http.Client{Transport: captchaTransport(func(r *http.Request) (*http.Response, error) {
				if tc.token == "" {
					t.Fatal("Google must not be called without token")
				}
				if r.URL.String() != "https://www.google.com/recaptcha/api/siteverify" {
					t.Fatal("wrong endpoint")
				}
				if err := r.ParseForm(); err != nil {
					t.Fatal(err)
				}
				if r.Form.Get("secret") != "test-secret" || r.Form.Get("response") != tc.token {
					t.Fatal("missing credentials/token")
				}
				response := httptest.NewRecorder()
				response.WriteString(tc.body)
				return response.Result(), nil
			})}
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = httptest.NewRequest("POST", "/api/v1/auth/admin/login", nil)
			got := requireAdminCaptcha(c, tc.token)
			if got != (tc.want == 200) || w.Code != tc.want {
				t.Fatalf("accepted=%v status=%d body=%s", got, w.Code, w.Body.String())
			}
		})
	}
}
