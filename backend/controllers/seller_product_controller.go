package controllers

import (
	"fmt"
	"math"
	"math/rand"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
)

type CreateSellerProductInput struct {
	Name          string  `json:"name" binding:"required"`
	SellerName    string  `json:"seller_name"`
	StoreName     string  `json:"store_name"`
	SellerContact string  `json:"seller_contact"`
	Location      string  `json:"location"`
	Category      string  `json:"category" binding:"required"`
	Subcategory   string  `json:"subcategory"`
	Price         float64 `json:"price" binding:"required"`
	OriginalPrice float64 `json:"original_price"`
	Stock         int     `json:"stock"`
	MinStockAlert int     `json:"min_stock_alert"`
	Unit          string  `json:"unit"`
	Status        string  `json:"status"`
	Image         string  `json:"image"`
	Description   string  `json:"description"`
	SKU           string  `json:"sku"`
}

type UpdateSellerProductInput struct {
	Name          string   `json:"name"`
	SellerName    string   `json:"seller_name"`
	StoreName     string   `json:"store_name"`
	SellerContact string   `json:"seller_contact"`
	Location      string   `json:"location"`
	Category      string   `json:"category"`
	Subcategory   string   `json:"subcategory"`
	Price         *float64 `json:"price"`
	OriginalPrice *float64 `json:"original_price"`
	Stock         *int     `json:"stock"`
	MinStockAlert *int     `json:"min_stock_alert"`
	Unit          string   `json:"unit"`
	Status        string   `json:"status"`
	Image         string   `json:"image"`
	Description   string   `json:"description"`
	SKU           string   `json:"sku"`
}

type SellerProductWithStore struct {
	models.SellerProduct
	ReviewCount  int64  `json:"review_count"`
	StorePhoto   string `json:"store_photo,omitempty"`
	SellerAvatar string `json:"seller_avatar,omitempty"`
}

func resolveProductRealRating(prod models.SellerProduct) (float64, int64) {
	var count int64
	var avg float64
	q := config.DB.Model(&models.ProductReview{}).Where("product_id = ? OR LOWER(product_name) = LOWER(?)", prod.ID, prod.Name)
	q.Count(&count)
	if count == 0 {
		return 0, 0
	}
	q.Select("COALESCE(AVG(rating), 0)").Scan(&avg)
	return math.Round(avg*10) / 10, count
}

func resolveSellerAvatarForProduct(prod models.SellerProduct) string {
	var seller models.Seller
	if strings.TrimSpace(prod.StoreName) != "" {
		config.DB.Where("LOWER(store_name) = LOWER(?)", strings.TrimSpace(prod.StoreName)).First(&seller)
	}
	if seller.ID == "" && strings.TrimSpace(prod.SellerName) != "" {
		config.DB.Where("LOWER(name) = LOWER(?)", strings.TrimSpace(prod.SellerName)).First(&seller)
	}
	if seller.ID == "" {
		config.DB.Where("id = ?", "usr-seller-fahda").First(&seller)
	}
	return strings.TrimSpace(seller.Avatar)
}

func sellerOwnsProduct(seller *models.Seller, prod models.SellerProduct) bool {
	if seller == nil {
		return false
	}
	if strings.TrimSpace(prod.SellerID) != "" {
		return strings.TrimSpace(prod.SellerID) == strings.TrimSpace(seller.ID)
	}
	sStore := strings.TrimSpace(seller.StoreName)
	pStore := strings.TrimSpace(prod.StoreName)
	if sStore != "" && pStore != "" && strings.EqualFold(pStore, sStore) {
		return true
	}
	return false
}

func verifiedSellerFilters() ([]string, []string) {
	var sellers []models.Seller
	config.DB.Where("status = ?", "Seller Terverifikasi").Find(&sellers)
	storeNames := make([]string, 0, len(sellers))
	sellerNames := make([]string, 0, len(sellers))
	for _, s := range sellers {
		if strings.TrimSpace(s.StoreName) != "" {
			storeNames = append(storeNames, strings.ToLower(strings.TrimSpace(s.StoreName)))
		}
		if strings.TrimSpace(s.Name) != "" {
			sellerNames = append(sellerNames, strings.ToLower(strings.TrimSpace(s.Name)))
		}
	}
	return storeNames, sellerNames
}

func GetSellerProducts(c *gin.Context) {
	var products []models.SellerProduct
	query := config.DB.Model(&models.SellerProduct{})

	isSellerRoute := strings.Contains(c.FullPath(), "/seller/products")
	if isSellerRoute {
		if seller := resolveOptionalAuthenticatedSeller(c); seller != nil {
			sStore := strings.TrimSpace(seller.StoreName)
			if sStore != "" {
				query = query.Where(
					"seller_id = ? OR ((seller_id = '' OR seller_id IS NULL) AND TRIM(store_name) != '' AND LOWER(TRIM(store_name)) = LOWER(?))",
					seller.ID, sStore,
				)
			} else {
				query = query.Where("seller_id = ?", seller.ID)
			}
		} else if !isAdminRequest(c) {
			// Public/buyer read via /seller/products only returns verified sellers' products.
			storeNames, sellerNames := verifiedSellerFilters()
			if len(storeNames) == 0 && len(sellerNames) == 0 {
				c.JSON(http.StatusOK, gin.H{"data": []SellerProductWithStore{}})
				return
			}
			query = query.Where("LOWER(store_name) IN ? OR LOWER(seller_name) IN ?", storeNames, sellerNames)
		}
	} else if !isAdminRequest(c) {
		// Buyer marketplace (/api/v1/products) only shows products from Admin-verified sellers.
		storeNames, sellerNames := verifiedSellerFilters()
		if len(storeNames) == 0 && len(sellerNames) == 0 {
			c.JSON(http.StatusOK, gin.H{"data": []SellerProductWithStore{}})
			return
		}
		query = query.Where("LOWER(store_name) IN ? OR LOWER(seller_name) IN ?", storeNames, sellerNames)
	}

	if search := c.Query("search"); search != "" {
		q := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(name) LIKE ? OR LOWER(category) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(seller_name) LIKE ? OR LOWER(store_name) LIKE ?", q, q, q, q, q)
	}

	if category := c.Query("category"); category != "" && category != "Semua" {
		query = query.Where("LOWER(category) = LOWER(?)", category)
	}

	if status := c.Query("status"); status != "" {
		switch strings.ToLower(status) {
		case "active", "aktif":
			query = query.Where("LOWER(status) = 'aktif'")
		case "low_stock", "stok menipis":
			query = query.Where("LOWER(status) = 'stok menipis' OR (stock > 0 AND stock <= min_stock_alert)")
		case "out_of_stock", "habis":
			query = query.Where("LOWER(status) = 'habis' OR stock = 0")
		case "review", "sedang diperiksa":
			query = query.Where("LOWER(status) = 'sedang diperiksa'")
		default:
			query = query.Where("LOWER(status) = LOWER(?)", status)
		}
	}

	query = query.Order("date_created DESC")

	if err := query.Find(&products).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch seller products"})
		return
	}

	enriched := make([]SellerProductWithStore, 0, len(products))
	for _, p := range products {
		av := resolveSellerAvatarForProduct(p)
		realRating, revCount := resolveProductRealRating(p)
		p.Rating = realRating
		enriched = append(enriched, SellerProductWithStore{
			SellerProduct: p,
			ReviewCount:   revCount,
			StorePhoto:    av,
			SellerAvatar:  av,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"data": enriched,
	})
}

func GetSellerProductByID(c *gin.Context) {
	id := c.Param("id")
	var product models.SellerProduct
	if err := config.DB.Where("id = ?", id).First(&product).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}

	if strings.Contains(c.FullPath(), "/seller/products") {
		if seller := resolveOptionalAuthenticatedSeller(c); seller != nil && !sellerOwnsProduct(seller, product) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke produk toko lain"})
			return
		}
	}

	av := resolveSellerAvatarForProduct(product)
	realRating, revCount := resolveProductRealRating(product)
	product.Rating = realRating
	c.JSON(http.StatusOK, gin.H{
		"data": SellerProductWithStore{
			SellerProduct: product,
			ReviewCount:   revCount,
			StorePhoto:    av,
			SellerAvatar:  av,
		},
	})
}

func CreateSellerProduct(c *gin.Context) {
	seller := resolveOptionalAuthenticatedSeller(c)
	isAdmin := isAdminRequest(c)
	if seller == nil && !isAdmin {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Token seller atau administrator diperlukan"})
		return
	}
	if seller != nil && !isSellerVerified(seller) {
		c.JSON(http.StatusForbidden, gin.H{
			"error": fmt.Sprintf("Akun toko Anda berstatus '%s'. Lengkapi KTP & NPWP dan tunggu verifikasi Admin sebelum menambahkan atau menjual produk.", seller.Status),
		})
		return
	}

	var input CreateSellerProductInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if input.Price < 0 || input.OriginalPrice < 0 || input.Stock < 0 || input.MinStockAlert < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Harga, stok, dan batas peringatan stok tidak boleh bernilai minus"})
		return
	}

	sellerName := strings.TrimSpace(input.SellerName)
	storeName := strings.TrimSpace(input.StoreName)
	contact := strings.TrimSpace(input.SellerContact)
	loc := strings.TrimSpace(input.Location)

	if seller != nil {
		sellerName = seller.Name
		storeName = seller.StoreName
		if contact == "" {
			contact = seller.Phone
		}
		if loc == "" {
			loc = seller.StoreAddress
		}
	}
	if sellerName == "" || storeName == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Identitas toko penjual wajib diisi"})
		return
	}

	minStock := input.MinStockAlert
	if minStock <= 0 {
		minStock = 10
	}

	status := input.Status
	if status == "" {
		if input.Stock == 0 {
			status = "Habis"
		} else if input.Stock <= minStock {
			status = "Stok Menipis"
		} else {
			status = "Aktif"
		}
	}

	unit := input.Unit
	if unit == "" {
		unit = "Pcs"
	}

	origPrice := input.OriginalPrice
	if origPrice <= 0 {
		origPrice = input.Price
	}

	sku := input.SKU
	if sku == "" {
		catPrefix := "AGR"
		if len(input.Category) >= 3 {
			catPrefix = strings.ToUpper(input.Category[:3])
		}
		sku = fmt.Sprintf("AGR-%s-%03d", catPrefix, rand.Intn(900)+100)
	}

	id := fmt.Sprintf("prod-%d", time.Now().UnixMilli()%100000)

	img := strings.TrimSpace(input.Image)

	sellerID := ""
	if seller != nil {
		sellerID = seller.ID
	} else if storeName != "" {
		var matchedSeller models.Seller
		if err := config.DB.Where("LOWER(TRIM(store_name)) = LOWER(?)", storeName).First(&matchedSeller).Error; err == nil {
			sellerID = matchedSeller.ID
		}
	}

	product := models.SellerProduct{
		ID:            id,
		SellerID:      sellerID,
		SellerName:    sellerName,
		StoreName:     storeName,
		SellerContact: contact,
		Location:      loc,
		Name:          input.Name,
		Category:      input.Category,
		Subcategory:   input.Subcategory,
		Price:         input.Price,
		OriginalPrice: origPrice,
		Stock:         input.Stock,
		MinStockAlert: minStock,
		Unit:          unit,
		Status:        status,
		Image:         img,
		Description:   input.Description,
		SKU:           sku,
		SoldCount:     0,
		Rating:        0,
		DateCreated:   time.Now(),
		DateUpdated:   time.Now(),
	}

	if err := config.DB.Create(&product).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create seller product: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": product,
	})
}

func UpdateSellerProduct(c *gin.Context) {
	id := c.Param("id")
	seller := resolveOptionalAuthenticatedSeller(c)
	isAdmin := isAdminRequest(c)
	if seller == nil && !isAdmin {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Token seller atau administrator diperlukan"})
		return
	}

	var product models.SellerProduct
	if err := config.DB.Where("id = ?", id).First(&product).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}

	if seller != nil {
		if !sellerOwnsProduct(seller, product) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke produk toko lain"})
			return
		}
		if !isSellerVerified(seller) {
			c.JSON(http.StatusForbidden, gin.H{
				"error": fmt.Sprintf("Akun toko Anda berstatus '%s'. Tunggu verifikasi Admin sebelum mengubah produk atau stok.", seller.Status),
			})
			return
		}
	}

	var input UpdateSellerProductInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if (input.Price != nil && *input.Price < 0) ||
		(input.OriginalPrice != nil && *input.OriginalPrice < 0) ||
		(input.Stock != nil && *input.Stock < 0) ||
		(input.MinStockAlert != nil && *input.MinStockAlert < 0) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Harga, stok, dan batas peringatan stok tidak boleh bernilai minus"})
		return
	}

	updates := map[string]interface{}{}
	if input.Name != "" {
		updates["name"] = input.Name
	}
	if seller == nil {
		if input.SellerName != "" {
			updates["seller_name"] = input.SellerName
		}
		if input.StoreName != "" {
			updates["store_name"] = input.StoreName
		}
	}
	if input.SellerContact != "" {
		updates["seller_contact"] = input.SellerContact
	}
	if input.Location != "" {
		updates["location"] = input.Location
	}
	if input.Category != "" {
		updates["category"] = input.Category
	}
	if input.Subcategory != "" {
		updates["subcategory"] = input.Subcategory
	}
	if input.Price != nil {
		updates["price"] = *input.Price
	}
	if input.OriginalPrice != nil {
		updates["original_price"] = *input.OriginalPrice
	}
	if input.Stock != nil {
		updates["stock"] = *input.Stock
		// Auto adjust status if not explicitly given
		if input.Status == "" {
			minStock := product.MinStockAlert
			if input.MinStockAlert != nil {
				minStock = *input.MinStockAlert
			}
			if *input.Stock == 0 {
				updates["status"] = "Habis"
			} else if *input.Stock <= minStock {
				updates["status"] = "Stok Menipis"
			} else if product.Status == "Habis" || product.Status == "Stok Menipis" {
				updates["status"] = "Aktif"
			}
		}
	}
	if input.MinStockAlert != nil {
		updates["min_stock_alert"] = *input.MinStockAlert
	}
	if input.Unit != "" {
		updates["unit"] = input.Unit
	}
	if input.Status != "" {
		updates["status"] = input.Status
	}
	if input.Image != "" {
		updates["image"] = input.Image
	}
	if input.Description != "" {
		updates["description"] = input.Description
	}
	if input.SKU != "" {
		updates["sku"] = input.SKU
	}

	updates["date_updated"] = time.Now()

	if err := config.DB.Model(&product).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update seller product"})
		return
	}

	config.DB.Where("id = ?", id).First(&product)
	c.JSON(http.StatusOK, gin.H{
		"data": product,
	})
}

func DeleteSellerProduct(c *gin.Context) {
	id := c.Param("id")
	seller := resolveOptionalAuthenticatedSeller(c)
	isAdmin := isAdminRequest(c)
	if seller == nil && !isAdmin {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Token seller atau administrator diperlukan"})
		return
	}

	var product models.SellerProduct
	if err := config.DB.Where("id = ?", id).First(&product).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}

	if seller != nil && !sellerOwnsProduct(seller, product) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses menghapus produk toko lain"})
		return
	}

	if err := config.DB.Delete(&product).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete seller product"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product deleted successfully"})
}
