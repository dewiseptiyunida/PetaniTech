package controllers

import (
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
)

type PromotionInput struct {
	SellerID       string  `json:"sellerId"`
	StoreName      string  `json:"storeName"`
	Code           string  `json:"code"`
	Name           string  `json:"name" binding:"required"`
	Type           string  `json:"type"`
	DiscountType   string  `json:"discountType"`
	DiscountValue  float64 `json:"discountValue" binding:"required,gt=0"`
	MaxDiscount    float64 `json:"maxDiscount"`
	MinPurchase    float64 `json:"minPurchase"`
	TargetCategory string  `json:"targetCategory"`
	StartDate      string  `json:"startDate"`
	EndDate        string  `json:"endDate"`
	Status         string  `json:"status"`
	TotalQuota     int     `json:"totalQuota"`
}

func normalizeDiscountType(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "fixed", "nominal":
		return "fixed"
	case "percentage", "persen":
		return "percentage"
	default:
		return "percentage"
	}
}

func parsePromoDate(raw string) (time.Time, bool) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return time.Time{}, false
	}
	if len(s) >= 10 {
		if t, err := time.Parse("2006-01-02", s[:10]); err == nil {
			return t, true
		}
	}
	for _, layout := range []string{"02 Jan 2006", "2 Jan 2006", time.RFC3339} {
		if t, err := time.Parse(layout, s); err == nil {
			return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC), true
		}
	}
	return time.Time{}, false
}

func isPromotionWithinDateWindow(promo models.Promotion, now time.Time) (bool, string) {
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	if start, ok := parsePromoDate(promo.StartDate); ok && today.Before(start) {
		return false, fmt.Sprintf("Promosi %s belum dimulai", promo.Code)
	}
	if end, ok := parsePromoDate(promo.EndDate); ok && today.After(end) {
		return false, fmt.Sprintf("Promosi %s sudah kedaluwarsa", promo.Code)
	}
	return true, ""
}

func computePromoDiscount(promo models.Promotion, subtotal float64) float64 {
	if subtotal <= 0 || promo.DiscountValue <= 0 {
		return 0
	}
	var disc float64
	if normalizeDiscountType(promo.DiscountType) == "fixed" {
		disc = promo.DiscountValue
	} else {
		disc = math.Round(subtotal * (promo.DiscountValue / 100.0))
		if promo.MaxDiscount > 0 && disc > promo.MaxDiscount {
			disc = promo.MaxDiscount
		}
	}
	if disc > subtotal {
		disc = subtotal
	}
	return disc
}

func promoCategoryMatches(targetCategory string, categories []string) bool {
	target := strings.TrimSpace(strings.ToLower(targetCategory))
	if target == "" || target == "semua" || target == "semua kategori" {
		return true
	}
	if len(categories) == 0 {
		return true
	}
	for _, cat := range categories {
		cLower := strings.TrimSpace(strings.ToLower(cat))
		if cLower == "" {
			continue
		}
		if strings.Contains(target, cLower) || strings.Contains(cLower, target) {
			return true
		}
	}
	return false
}

func GetPromotions(c *gin.Context) {
	var promos []models.Promotion
	query := config.DB.Model(&models.Promotion{}).Order("created_at DESC")

	if strings.Contains(c.FullPath(), "/seller/promotions") {
		if seller := resolveOptionalAuthenticatedSeller(c); seller != nil {
			query = query.Where(
				"seller_id = ? OR seller_id = ? OR LOWER(store_name) = LOWER(?)",
				seller.ID, seller.StoreID, seller.StoreName,
			)
		} else if !isAdminRequest(c) {
			c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller atau administrator diperlukan"})
			return
		}
	}

	if status := strings.TrimSpace(c.Query("status")); status != "" && status != "all" {
		query = query.Where("LOWER(status) = LOWER(?)", status)
	}
	if activeOnly := strings.TrimSpace(c.Query("active_only")); activeOnly == "true" || activeOnly == "1" {
		query = query.Where("LOWER(status) = 'aktif' AND used_count < total_quota")
	}
	if sellerID := strings.TrimSpace(c.Query("seller_id")); sellerID != "" {
		query = query.Where("seller_id = ?", sellerID)
	}
	if storeName := strings.TrimSpace(c.Query("store_name")); storeName != "" {
		query = query.Where("LOWER(store_name) = LOWER(?) OR store_name = ''", storeName)
	}
	if promoType := strings.TrimSpace(c.Query("type")); promoType != "" && promoType != "all" {
		query = query.Where("LOWER(type) = LOWER(?)", promoType)
	}

	if err := query.Find(&promos).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat daftar promosi"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": promos,
	})
}

func CreatePromotion(c *gin.Context) {
	var input PromotionInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Data promosi tidak valid: " + err.Error()})
		return
	}
	if input.DiscountValue <= 0 || input.MaxDiscount < 0 || input.MinPurchase < 0 || input.TotalQuota <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Nilai diskon, maks. diskon, min. pembelian, dan kuota tidak boleh bernilai minus"})
		return
	}

	seller, sellerErr := requireAuthenticatedSeller(c)
	var sellerID string
	var storeName string
	if sellerErr == nil && seller != nil {
		if !isSellerVerified(seller) {
			c.JSON(http.StatusForbidden, gin.H{
				"message": fmt.Sprintf("Akun toko Anda berstatus '%s'. Tunggu verifikasi Admin sebelum membuat promosi.", seller.Status),
			})
			return
		}
		sellerID = seller.ID
		storeName = seller.StoreName
	} else {
		// Allow authenticated Admin from Admin Panel creating promos for a store
		authHeader := strings.TrimSpace(c.GetHeader("Authorization"))
		parts := strings.SplitN(authHeader, " ", 2)
		isAdmin := false
		if len(parts) == 2 && strings.EqualFold(parts[0], "Bearer") {
			if claims, err := utils.ValidateToken(strings.TrimSpace(parts[1])); err == nil && claims["user_id"] != nil {
				var adminUser models.User
				if err := config.DB.Where("id = ?", fmt.Sprintf("%v", claims["user_id"])).First(&adminUser).Error; err == nil &&
					strings.EqualFold(strings.TrimSpace(adminUser.Role), "admin") &&
					!strings.EqualFold(strings.TrimSpace(adminUser.Status), "suspended") {
					isAdmin = true
				}
			}
		}
		if !isAdmin {
			c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller atau administrator diperlukan"})
			return
		}
		sellerID = strings.TrimSpace(input.SellerID)
		storeName = strings.TrimSpace(input.StoreName)
	}

	now := time.Now()
	promoID := fmt.Sprintf("PRM-%d", now.UnixMilli()%1000000)

	code := strings.ToUpper(strings.TrimSpace(input.Code))
	code = strings.ReplaceAll(code, " ", "")
	if code == "" {
		code = promoID
	}

	promoType := strings.TrimSpace(input.Type)
	if promoType == "" {
		promoType = "Diskon Produk"
	}

	discType := normalizeDiscountType(input.DiscountType)

	discVal := input.DiscountValue
	if discType == "percentage" && discVal > 100 {
		discVal = 100
	}

	quota := input.TotalQuota
	if quota <= 0 {
		quota = 100
	}

	targetCategory := strings.TrimSpace(input.TargetCategory)
	if targetCategory == "" {
		targetCategory = "Semua Kategori"
	}

	startDate := strings.TrimSpace(input.StartDate)
	if startDate == "" {
		startDate = now.Format("02 Jan 2006")
	}
	endDate := strings.TrimSpace(input.EndDate)
	if endDate == "" {
		endDate = now.AddDate(0, 0, 30).Format("02 Jan 2006")
	}

	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = "Aktif"
	}

	promo := models.Promotion{
		ID:             promoID,
		SellerID:       sellerID,
		StoreName:      storeName,
		Code:           code,
		Name:           strings.TrimSpace(input.Name),
		Type:           promoType,
		DiscountType:   discType,
		DiscountValue:  discVal,
		MaxDiscount:    input.MaxDiscount,
		MinPurchase:    input.MinPurchase,
		TargetCategory: targetCategory,
		StartDate:      startDate,
		EndDate:        endDate,
		Status:         status,
		UsedCount:      0,
		TotalQuota:     quota,
	}

	if err := config.DB.Create(&promo).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal menyimpan promosi: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Promosi berhasil dibuat",
		"data":    promo,
	})
}

func UpdatePromotion(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	seller := resolveOptionalAuthenticatedSeller(c)
	isAdmin := isAdminRequest(c)
	if seller == nil && !isAdmin {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller atau administrator diperlukan"})
		return
	}

	var promo models.Promotion
	if err := config.DB.Where("id = ? OR LOWER(code) = LOWER(?)", id, id).First(&promo).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Promosi tidak ditemukan"})
		return
	}
	if seller != nil {
		owns := promo.SellerID == seller.ID || promo.SellerID == seller.StoreID || strings.EqualFold(promo.StoreName, seller.StoreName)
		if !owns {
			c.JSON(http.StatusForbidden, gin.H{"message": "Anda tidak memiliki akses mengubah promosi toko lain"})
			return
		}
		if !isSellerVerified(seller) {
			c.JSON(http.StatusForbidden, gin.H{"message": "Akun toko Anda belum diverifikasi Admin"})
			return
		}
	}

	var input struct {
		Code           *string  `json:"code"`
		Name           *string  `json:"name"`
		Type           *string  `json:"type"`
		DiscountType   *string  `json:"discountType"`
		DiscountValue  *float64 `json:"discountValue"`
		MaxDiscount    *float64 `json:"maxDiscount"`
		MinPurchase    *float64 `json:"minPurchase"`
		TargetCategory *string  `json:"targetCategory"`
		StartDate      *string  `json:"startDate"`
		EndDate        *string  `json:"endDate"`
		Status         *string  `json:"status"`
		TotalQuota     *int     `json:"totalQuota"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Data pembaruan tidak valid"})
		return
	}
	if (input.DiscountValue != nil && *input.DiscountValue <= 0) ||
		(input.MaxDiscount != nil && *input.MaxDiscount < 0) ||
		(input.MinPurchase != nil && *input.MinPurchase < 0) ||
		(input.TotalQuota != nil && *input.TotalQuota <= 0) {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Nilai diskon, maks. diskon, min. pembelian, dan kuota tidak boleh bernilai minus"})
		return
	}

	if input.Code != nil && strings.TrimSpace(*input.Code) != "" {
		promo.Code = strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(*input.Code), " ", ""))
	}
	if input.Name != nil && strings.TrimSpace(*input.Name) != "" {
		promo.Name = strings.TrimSpace(*input.Name)
	}
	if input.Type != nil && strings.TrimSpace(*input.Type) != "" {
		promo.Type = strings.TrimSpace(*input.Type)
	}
	if input.DiscountType != nil {
		promo.DiscountType = normalizeDiscountType(*input.DiscountType)
	}
	if input.DiscountValue != nil && *input.DiscountValue > 0 {
		promo.DiscountValue = *input.DiscountValue
	}
	if input.MaxDiscount != nil {
		promo.MaxDiscount = *input.MaxDiscount
	}
	if input.MinPurchase != nil {
		promo.MinPurchase = *input.MinPurchase
	}
	if input.TargetCategory != nil {
		promo.TargetCategory = strings.TrimSpace(*input.TargetCategory)
	}
	if input.StartDate != nil && strings.TrimSpace(*input.StartDate) != "" {
		promo.StartDate = strings.TrimSpace(*input.StartDate)
	}
	if input.EndDate != nil && strings.TrimSpace(*input.EndDate) != "" {
		promo.EndDate = strings.TrimSpace(*input.EndDate)
	}
	if input.Status != nil && strings.TrimSpace(*input.Status) != "" {
		promo.Status = strings.TrimSpace(*input.Status)
	}
	if input.TotalQuota != nil && *input.TotalQuota > 0 {
		promo.TotalQuota = *input.TotalQuota
	}

	if err := config.DB.Save(&promo).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui promosi"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Promosi berhasil diperbarui",
		"data":    promo,
	})
}

func DeletePromotion(c *gin.Context) {
	id := strings.TrimSpace(c.Param("id"))
	seller := resolveOptionalAuthenticatedSeller(c)
	isAdmin := isAdminRequest(c)
	if seller == nil && !isAdmin {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller atau administrator diperlukan"})
		return
	}
	if seller != nil {
		var promo models.Promotion
		if err := config.DB.Where("id = ?", id).First(&promo).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"message": "Promosi tidak ditemukan"})
			return
		}
		owns := promo.SellerID == seller.ID || promo.SellerID == seller.StoreID || strings.EqualFold(promo.StoreName, seller.StoreName)
		if !owns {
			c.JSON(http.StatusForbidden, gin.H{"message": "Anda tidak memiliki akses menghapus promosi toko lain"})
			return
		}
	}
	res := config.DB.Where("id = ?", id).Delete(&models.Promotion{})
	if res.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal menghapus promosi"})
		return
	}
	if res.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"message": "Promosi tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Promosi berhasil dihapus"})
}

func ValidatePromotion(c *gin.Context) {
	var input struct {
		PromotionID string   `json:"promotionId"`
		Code        string   `json:"code"`
		Subtotal    float64  `json:"subtotal" binding:"required,gt=0"`
		StoreName   string   `json:"storeName"`
		Categories  []string `json:"categories"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Parameter validasi promo tidak valid"})
		return
	}

	key := strings.TrimSpace(input.PromotionID)
	if key == "" {
		key = strings.TrimSpace(input.Code)
	}
	if key == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Kode atau ID promosi diperlukan"})
		return
	}

	var promo models.Promotion
	if err := config.DB.Where("id = ? OR LOWER(code) = LOWER(?)", key, key).First(&promo).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Kode promosi tidak ditemukan"})
		return
	}

	if !strings.EqualFold(promo.Status, "Aktif") {
		c.JSON(http.StatusBadRequest, gin.H{"message": fmt.Sprintf("Promosi %s berstatus %s", promo.Code, promo.Status)})
		return
	}
	if ok, reason := isPromotionWithinDateWindow(promo, time.Now()); !ok {
		c.JSON(http.StatusBadRequest, gin.H{"message": reason})
		return
	}
	if promo.UsedCount >= promo.TotalQuota {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Kuota promosi ini sudah habis"})
		return
	}
	if input.Subtotal < promo.MinPurchase {
		c.JSON(http.StatusBadRequest, gin.H{
			"message": fmt.Sprintf("Minimal pembelian untuk promo ini %s", formatRupiahSimple(promo.MinPurchase)),
		})
		return
	}
	if strings.TrimSpace(input.StoreName) != "" && strings.TrimSpace(promo.StoreName) != "" &&
		!strings.EqualFold(strings.TrimSpace(input.StoreName), strings.TrimSpace(promo.StoreName)) {
		c.JSON(http.StatusBadRequest, gin.H{
			"message": fmt.Sprintf("Voucher %s tidak berlaku di toko %s. Khusus untuk toko %s.", promo.Code, strings.TrimSpace(input.StoreName), promo.StoreName),
		})
		return
	}
	if !promoCategoryMatches(promo.TargetCategory, input.Categories) {
		c.JSON(http.StatusBadRequest, gin.H{
			"message": fmt.Sprintf("Promo ini khusus kategori %s", promo.TargetCategory),
		})
		return
	}

	disc := computePromoDiscount(promo, input.Subtotal)
	c.JSON(http.StatusOK, gin.H{
		"valid":          true,
		"discountAmount": disc,
		"promotion":      promo,
	})
}
