package controllers

import (
	"fmt"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

func validateImageUpload(file *multipart.FileHeader) (string, bool) {
	if file.Size > 5<<20 {
		return "", false
	}
	stream, err := file.Open()
	if err != nil {
		return "", false
	}
	defer stream.Close()
	buffer := make([]byte, 512)
	n, _ := stream.Read(buffer)
	ext, ok := map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}[http.DetectContentType(buffer[:n])]
	return ext, ok
}

// GetAsset handles asset requests (e.g. from Flutter's ApiClient.getAsset)
// If filepath is an external URL, it redirects to it.
// If filepath matches a local file in assets/ or uploads/, it serves it.
// Otherwise, it serves a high-quality agriculture placeholder.
func GetAsset(c *gin.Context) {
	raw := c.Param("filepath")
	raw = strings.TrimPrefix(raw, "/")

	// Menormalkan URL jika ada prefix http:/ atau https:/
	if strings.HasPrefix(raw, "http:/") && !strings.HasPrefix(raw, "http://") {
		raw = "http://" + strings.TrimPrefix(raw, "http:/")
	} else if strings.HasPrefix(raw, "https:/") && !strings.HasPrefix(raw, "https://") {
		raw = "https://" + strings.TrimPrefix(raw, "https:/")
	}

	// Jika berupa URL internet langsung (Unsplash, Cloudinary, S3, dll)
	if strings.HasPrefix(raw, "http://") || strings.HasPrefix(raw, "https://") {
		c.Redirect(http.StatusFound, raw)
		return
	}

	cleanName := strings.TrimPrefix(raw, "asset:")
	cleanUpload := strings.TrimPrefix(raw, "uploads/")
	cleanAsset := strings.TrimPrefix(raw, "assets/")

	// Cek apakah file fisik ada di folder lokal uploads atau assets dengan validasi containment
	type candidateSpec struct {
		baseDir string
		relPath string
	}
	candidates := []candidateSpec{
		{"uploads", raw},
		{"uploads", cleanUpload},
		{"assets", raw},
		{"assets", cleanAsset},
		{"assets", cleanName},
		{"assets", cleanName + ".jpg"},
		{"assets", cleanName + ".png"},
		{"assets", strings.ToLower(cleanName) + ".jpg"},
		{"assets", strings.ToLower(cleanName) + ".png"},
		{"uploads", cleanName},
		{"uploads", cleanName + ".jpg"},
		{"uploads", cleanName + ".png"},
	}
	for _, spec := range candidates {
		safePath, ok := resolveContainedAssetPath(spec.baseDir, spec.relPath)
		if !ok {
			continue
		}
		if info, err := os.Stat(safePath); err == nil && !info.IsDir() {
			c.File(safePath)
			return
		}
	}

	// Fallback gambar pertanian dari Unsplash yang stabil
	c.Redirect(http.StatusFound, "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80")
}

func resolveContainedAssetPath(baseDir, relInput string) (string, bool) {
	if strings.TrimSpace(relInput) == "" || strings.Contains(relInput, "\x00") {
		return "", false
	}
	// Normalisasi separator Windows/Unix agar path traversal seperti "..\" juga terdeteksi
	normalized := strings.ReplaceAll(relInput, "\\", "/")
	cleanRel := filepath.Clean(filepath.FromSlash(normalized))
	absBase, err := filepath.Abs(baseDir)
	if err != nil {
		return "", false
	}
	absTarget, err := filepath.Abs(filepath.Join(absBase, cleanRel))
	if err != nil {
		return "", false
	}
	rel, err := filepath.Rel(absBase, absTarget)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel) {
		return "", false
	}
	return absTarget, true
}

// saveUploadedImage validates and persists an uploaded image to uploads/ and returns the saved filename.
func saveUploadedImage(c *gin.Context, file *multipart.FileHeader, prefixFallback string) (string, int, string) {
	if file == nil {
		return "", http.StatusBadRequest, "No file uploaded"
	}
	if file.Size > 5<<20 {
		return "", http.StatusRequestEntityTooLarge, "Image exceeds 5 MiB"
	}
	stream, openErr := file.Open()
	if openErr != nil {
		return "", http.StatusBadRequest, "Invalid image"
	}
	buffer := make([]byte, 512)
	n, _ := stream.Read(buffer)
	stream.Close()
	mime := http.DetectContentType(buffer[:n])
	allowed := map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}
	imageExt, valid := allowed[mime]
	if !valid {
		return "", http.StatusBadRequest, "Only JPEG, PNG, WebP and GIF images allowed"
	}

	if err := os.MkdirAll("uploads", os.ModePerm); err != nil {
		return "", http.StatusInternalServerError, "Failed to create uploads directory"
	}

	ext := imageExt
	if ext == "" || len(ext) > 6 {
		contentType := strings.ToLower(file.Header.Get("Content-Type"))
		switch {
		case strings.Contains(contentType, "png"):
			ext = ".png"
		case strings.Contains(contentType, "webp"):
			ext = ".webp"
		case strings.Contains(contentType, "gif"):
			ext = ".gif"
		default:
			ext = ".jpg"
		}
	}

	baseName := strings.TrimSuffix(filepath.Base(file.Filename), filepath.Ext(file.Filename))
	baseName = strings.ReplaceAll(baseName, " ", "_")
	baseName = strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '_' || r == '-' {
			return r
		}
		return '_'
	}, baseName)
	if baseName == "" || baseName == "blob" {
		if prefixFallback != "" {
			baseName = prefixFallback
		} else {
			baseName = "upload"
		}
	}
	if len(baseName) > 32 {
		baseName = baseName[:32]
	}

	uniqueName := fmt.Sprintf("%s_%d%s", strings.ToLower(baseName), time.Now().UnixNano(), ext)
	dst := filepath.Join("uploads", uniqueName)
	if err := c.SaveUploadedFile(file, dst); err != nil {
		return "", http.StatusInternalServerError, "Failed to save file"
	}
	return uniqueName, http.StatusOK, ""
}

// UploadFile handles multipart file uploads (e.g. avatars, pictures)
func UploadFile(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		file, err = c.FormFile("avatar")
		if err != nil {
			file, err = c.FormFile("image")
		}
	}

	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No file uploaded or invalid form field"})
		return
	}

	uniqueName, statusCode, errMsg := saveUploadedImage(c, file, "upload")
	if errMsg != "" {
		c.JSON(statusCode, gin.H{"error": errMsg})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": "success",
		"data": gin.H{
			"filename": uniqueName,
			"url":      uniqueName,
		},
	})
}
