package config

import (
	"errors"
	"fmt"
	"net/mail"
	"strings"
	"unicode/utf8"

	"backend-petani-tech/models"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/gorm/logger"
)

// SeedAdmin creates one administrator and reports whether it was newly created.
func SeedAdmin(email string, password []byte) (bool, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email {
		return false, errors.New("enter a valid admin email address")
	}
	if !utf8.Valid(password) || utf8.RuneCount(password) < 12 || len(password) > 72 {
		return false, errors.New("admin password must contain at least 12 characters and at most 72 bytes")
	}

	db, err := openDatabase()
	if err != nil {
		return false, fmt.Errorf("connect to the database: %w", err)
	}
	pool, err := db.DB()
	if err != nil {
		return false, fmt.Errorf("open the database pool: %w", err)
	}
	defer pool.Close()
	db = db.Session(&gorm.Session{Logger: logger.Discard})

	if exists, err := existingAdmin(db, email); exists || err != nil {
		return false, err
	}
	hash, err := bcrypt.GenerateFromPassword(password, bcrypt.DefaultCost)
	if err != nil {
		return false, fmt.Errorf("hash the admin password: %w", err)
	}
	user := models.User{
		FirstName:    "PetaniTech",
		LastName:     "Admin",
		Email:        email,
		PasswordHash: string(hash),
		Role:         "admin",
		Status:       "active",
	}
	result := db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "email"}},
		DoNothing: true,
	}).Create(&user)
	if result.Error != nil {
		return false, fmt.Errorf("create the admin account: %w", result.Error)
	}
	if result.RowsAffected == 1 {
		return true, nil
	}
	if exists, err := existingAdmin(db, email); exists || err != nil {
		return false, err
	}
	return false, errors.New("the conflicting account changed during seeding; try again")
}

func existingAdmin(db *gorm.DB, email string) (bool, error) {
	var user models.User
	err := db.Select("role", "status").Where("LOWER(email) = ?", email).First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("check for an existing admin account: %w", err)
	}
	if !strings.EqualFold(strings.TrimSpace(user.Role), "admin") ||
		!strings.EqualFold(strings.TrimSpace(user.Status), "active") {
		return false, errors.New("the email already belongs to an account that is not an active admin")
	}
	return true, nil
}
