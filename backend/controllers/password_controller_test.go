package controllers

import (
	"errors"
	"testing"
)

func TestNormalizeSMTPPassStripsSpacesForGmail(t *testing.T) {
	got := normalizeSMTPPass("smtp.gmail.com", "  abcd efgh ijkl mnop  ")
	if got != "abcdefghijklmnop" {
		t.Fatalf("normalizeSMTPPass(gmail) = %q, want %q", got, "abcdefghijklmnop")
	}

	other := normalizeSMTPPass("smtp.mailtrap.io", "  abc def  ")
	if other != "abc def" {
		t.Fatalf("normalizeSMTPPass(non-gmail) = %q, want %q", other, "abc def")
	}
}

func TestResolveEnvelopeFromExtractsBareAddress(t *testing.T) {
	got := resolveEnvelopeFrom("PetaniTech <noreply@gmail.com>", "fallback@gmail.com")
	if got != "noreply@gmail.com" {
		t.Fatalf("resolveEnvelopeFrom = %q, want %q", got, "noreply@gmail.com")
	}

	fallback := resolveEnvelopeFrom("invalid-from", "owner@gmail.com")
	if fallback != "owner@gmail.com" {
		t.Fatalf("resolveEnvelopeFrom fallback = %q, want %q", fallback, "owner@gmail.com")
	}
}

func TestSendResetOTPEmailReturnsFalseWhenUnconfiguredOrPlaceholder(t *testing.T) {
	t.Setenv("SMTP_HOST", "")
	t.Setenv("SMTP_USER", "")
	t.Setenv("SMTP_PASS", "")

	sent, err := sendResetOTPEmail("user@example.com", "123456")
	if err != nil {
		t.Fatalf("unexpected err: %v", err)
	}
	if sent {
		t.Fatalf("expected sent=false when SMTP env vars are empty")
	}

	t.Setenv("SMTP_HOST", "smtp.gmail.com")
	t.Setenv("SMTP_USER", "emailpengirim@gmail.com")
	t.Setenv("SMTP_PASS", "16_digit_app_password_google")
	sentPlaceholder, errPlaceholder := sendResetOTPEmail("user@example.com", "123456")
	if errPlaceholder != nil {
		t.Fatalf("unexpected err for placeholder: %v", errPlaceholder)
	}
	if sentPlaceholder {
		t.Fatalf("expected sent=false when placeholder SMTP values are used")
	}
}

func TestClassifySMTPErrorGivesActionableHints(t *testing.T) {
	authErr := classifySMTPError(errors.New("535 5.7.8 Username and Password not accepted"))
	if authErr == "Gagal mengirim email verifikasi. Periksa konfigurasi SMTP server." {
		t.Fatalf("expected specific 535 hint, got generic %q", authErr)
	}
}

func TestResolveSMTPConfigSupportsMailEnvAndSkipsPlaceholders(t *testing.T) {
	t.Setenv("SMTP_HOST", "smtp.gmail.com")
	t.Setenv("SMTP_PORT", "587")
	t.Setenv("SMTP_USER", "emailpengirim@gmail.com")
	t.Setenv("SMTP_PASS", "16_digit_app_password_google")
	t.Setenv("SMTP_FROM", "PetaniTech <emailpengirim@gmail.com>")
	t.Setenv("MAIL_HOST", "smtp.gmail.com")
	t.Setenv("MAIL_PORT", "587")
	t.Setenv("MAIL_USERNAME", "real-sender@gmail.com")
	t.Setenv("MAIL_PASSWORD", "abcd efgh ijkl mnop")
	t.Setenv("MAIL_FROM_ADDRESS", "real-sender@gmail.com")
	t.Setenv("MAIL_FROM_NAME", "PetaniTech")

	host, port, user, pass, fromHeader := resolveSMTPConfig()
	if host != "smtp.gmail.com" || port != "587" {
		t.Fatalf("unexpected host/port: %s:%s", host, port)
	}
	if user != "real-sender@gmail.com" || pass != "abcdefghijklmnop" {
		t.Fatalf("expected MAIL_* fallback when SMTP_* is placeholder, got user=%q passLen=%d", user, len(pass))
	}
	if fromHeader != "PetaniTech <real-sender@gmail.com>" {
		t.Fatalf("unexpected fromHeader: %q", fromHeader)
	}
}
