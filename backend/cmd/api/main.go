package main

import (
	"backend-petani-tech/middleware"
	"bytes"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/routes"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	// Load environment variables
	err := godotenv.Load()
	if err != nil {
		log.Println("Warning: Error loading .env file or file not found")
	}
	if len(os.Args) > 1 && os.Args[1] == "seed-admin" {
		if len(os.Args) != 3 {
			log.Fatal("Usage: api seed-admin EMAIL (reads password from standard input)")
		}
		password, err := io.ReadAll(io.LimitReader(os.Stdin, 75))
		if err != nil {
			log.Fatal("Read admin password: ", err)
		}
		password = bytes.TrimSuffix(bytes.TrimSuffix(password, []byte("\n")), []byte("\r"))
		created, err := config.SeedAdmin(os.Args[2], password)
		if err != nil {
			log.Fatal("Seed admin: ", err)
		}
		if created {
			log.Println("Admin account created.")
		} else {
			log.Println("Active admin account already exists.")
		}
		return
	}

	// Initialize Database and AutoMigrate
	if len(os.Getenv("JWT_SECRET")) < 32 {
		log.Fatal("JWT_SECRET must contain at least 32 bytes")
	}
	config.ConnectDatabase()

	// Initialize Gin router (Hanya sekali di sini)
	r := gin.Default()
	if err := r.SetTrustedProxies(nil); err != nil {
		log.Fatal(err)
	}

	// Konfigurasi CORS
	allowedOrigins := parseAllowedOrigins(os.Getenv("CORS_ALLOWED_ORIGINS"))
	r.Use(cors.New(buildCORSConfig(allowedOrigins)))
	r.Use(middleware.LoginRateLimit(), middleware.SecurityBoundary())

	// Register API Routes
	routes.RegisterRoutes(r)

	// Health check endpoint
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status": "healthy",
		})
	})

	// Run server
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server is running on port %s", port)
	server := &http.Server{Addr: ":" + port, Handler: r, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 1 << 20}
	log.Fatal(server.ListenAndServe())
}

// parseAllowedOrigins splits a comma-separated CORS_ALLOWED_ORIGINS env string.
func parseAllowedOrigins(raw string) []string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return []string{"http://localhost:3000"}
	}
	var origins []string
	for _, item := range strings.Split(trimmed, ",") {
		if origin := strings.TrimSpace(item); origin != "" {
			origins = append(origins, origin)
		}
	}
	if len(origins) == 0 {
		return []string{"http://localhost:3000"}
	}
	return origins
}

// isAllowedCORSOrigin checks configured origins and allows loopback ports in non-release mode.
func isAllowedCORSOrigin(origin string, configuredOrigins []string) bool {
	trimmedOrigin := strings.TrimSpace(origin)
	if trimmedOrigin == "" {
		return false
	}
	for _, allowed := range configuredOrigins {
		if strings.EqualFold(trimmedOrigin, strings.TrimSpace(allowed)) {
			return true
		}
	}
	if gin.Mode() == gin.ReleaseMode {
		return false
	}
	parsed, err := url.Parse(trimmedOrigin)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") {
		return false
	}
	host := strings.ToLower(parsed.Hostname())
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

// buildCORSConfig builds Gin CORS settings supporting configured and local dev origins.
func buildCORSConfig(configuredOrigins []string) cors.Config {
	cfg := cors.DefaultConfig()
	cfg.AllowOriginFunc = func(origin string) bool {
		return isAllowedCORSOrigin(origin, configuredOrigins)
	}
	cfg.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"}
	cfg.AllowHeaders = []string{"Origin", "Content-Length", "Content-Type", "Authorization"}
	return cfg
}
