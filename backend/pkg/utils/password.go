package utils

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// ValidatePasswordStrength enforces minimum 8 characters (max 72 bytes for bcrypt)
// with at least 1 numeric digit and 1 symbol character.
func ValidatePasswordStrength(password string) string {
	runeCount := utf8.RuneCountInString(password)
	if runeCount < 8 {
		return "Kata sandi minimal 8 karakter, serta harus mengandung angka dan simbol"
	}
	if len(password) > 72 {
		return "Kata sandi maksimal 72 karakter"
	}

	var hasDigit, hasSymbol bool
	for _, r := range password {
		if unicode.IsDigit(r) {
			hasDigit = true
		} else if !unicode.IsLetter(r) && !unicode.IsSpace(r) {
			hasSymbol = true
		}
	}

	var missing []string
	if !hasDigit {
		missing = append(missing, "angka")
	}
	if !hasSymbol {
		missing = append(missing, "simbol (mis. @, #, !)")
	}
	if len(missing) > 0 {
		return "Kata sandi harus mengandung " + strings.Join(missing, " dan ")
	}
	return ""
}
