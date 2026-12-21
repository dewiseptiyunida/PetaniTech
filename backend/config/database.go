package config

import (
	"fmt"
	"log"
	"os"

	"backend-petani-tech/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func openDatabase() (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=disable TimeZone=Asia/Jakarta",
		os.Getenv("DB_HOST"),
		os.Getenv("DB_USER"),
		os.Getenv("DB_PASSWORD"),
		os.Getenv("DB_NAME"),
		os.Getenv("DB_PORT"),
	)
	return gorm.Open(postgres.Open(dsn), &gorm.Config{})
}

func ConnectDatabase() {
	database, err := openDatabase()
	if err != nil {
		log.Fatal("Failed to connect to database!", err)
	}

	err = database.AutoMigrate(
		&models.User{},
		&models.Farm{},
		&models.Post{},
		&models.Community{},
		&models.DiseasePrediction{},
		&models.SellerProduct{},
		&models.Seller{},
		&models.SellerOrder{},
		&models.SellerOrderItem{},
		&models.SellerTransaction{},
		&models.InsectDetection{},
		&models.IoTDevice{},
		&models.ChatRoom{},
		&models.ChatMessage{},
		&models.CartItem{},
		&models.UserAddress{},
		&models.ProductReview{},
		&models.NotificationRead{},
		&models.Promotion{},
		&models.Commodity{},
		&models.PasswordResetToken{},
	)
	if err != nil {
		log.Fatal("Failed to migrate database!", err)
	}

	DB = database
	SeedDatabase(database)
	database.Model(&models.Seller{}).
		Where("id = ? AND store_address = ?", "usr-seller-fahda", "Jl. Raya Indramayu - Cirebon No. 88, Kec. Jatibarang, Kab. Indramayu, Jawa Barat 45214").
		Update("store_address", "")
	fmt.Println("Database connection successfully opened and migrated")
}
