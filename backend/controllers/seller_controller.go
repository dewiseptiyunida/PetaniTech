package controllers

import (
	"errors"
	"fmt"
	"math"
	"math/rand"
	"mime/multipart"
	"net/http"
	"net/mail"
	"sort"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/utils"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Helper untuk memvalidasi token seller yang sedang login (tanpa fallback akun default).
func requireAuthenticatedSeller(c *gin.Context) (*models.Seller, error) {
	authHeader := strings.TrimSpace(c.GetHeader("Authorization"))
	if authHeader == "" {
		return nil, fmt.Errorf("missing authorization header")
	}
	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return nil, fmt.Errorf("invalid authorization header")
	}

	tokenString := strings.TrimSpace(parts[1])
	claims, err := utils.ValidateToken(tokenString)
	if err != nil || claims["user_id"] == nil {
		return nil, fmt.Errorf("invalid or expired token")
	}

	userID := fmt.Sprintf("%v", claims["user_id"])
	var seller models.Seller
	if err := config.DB.Where("id = ? OR user_id = ? OR email = ?", userID, userID, userID).First(&seller).Error; err != nil {
		return nil, fmt.Errorf("seller not found")
	}
	return &seller, nil
}

func resolveOptionalAuthenticatedSeller(c *gin.Context) *models.Seller {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		return nil
	}
	return seller
}

func resolveBuyerUserIDFromContext(c *gin.Context) string {
	authHeader := strings.TrimSpace(c.GetHeader("Authorization"))
	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return ""
	}
	tok := strings.TrimSpace(parts[1])
	if tok == "" || tok == "null" || tok == "undefined" {
		return ""
	}
	if claims, err := utils.ValidateToken(tok); err == nil {
		if uid, ok := claims["user_id"].(string); ok {
			return strings.TrimSpace(uid)
		}
	}
	return ""
}

func isAdminRequest(c *gin.Context) bool {
	authHeader := strings.TrimSpace(c.GetHeader("Authorization"))
	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return false
	}
	claims, err := utils.ValidateToken(strings.TrimSpace(parts[1]))
	if err != nil || claims["user_id"] == nil {
		return false
	}
	var adminUser models.User
	if err := config.DB.Where("id = ?", fmt.Sprintf("%v", claims["user_id"])).First(&adminUser).Error; err != nil {
		return false
	}
	return strings.EqualFold(strings.TrimSpace(adminUser.Role), "admin") &&
		!strings.EqualFold(strings.TrimSpace(adminUser.Status), "suspended")
}

func isSellerVerified(seller *models.Seller) bool {
	return seller != nil && strings.EqualFold(strings.TrimSpace(seller.Status), "Seller Terverifikasi")
}

func sellerOwnsOrder(seller *models.Seller, order models.SellerOrder) bool {
	if seller == nil {
		return false
	}
	if strings.TrimSpace(order.SellerID) != "" && (order.SellerID == seller.ID || order.SellerID == seller.StoreID) {
		return true
	}
	if strings.TrimSpace(order.StoreName) != "" && strings.EqualFold(strings.TrimSpace(order.StoreName), strings.TrimSpace(seller.StoreName)) {
		return true
	}
	return false
}

// ── Auth Seller ─────────────────────────────────────────────────────────────

func hydrateSellerRealRating(seller *models.Seller) {
	if seller == nil {
		return
	}
	var sellerOrderIDs []string
	config.DB.Model(&models.SellerOrder{}).
		Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName).
		Pluck("id", &sellerOrderIDs)

	var revCount int64
	var avgRating float64
	if len(sellerOrderIDs) > 0 {
		q := config.DB.Model(&models.ProductReview{}).Where("order_id IN ?", sellerOrderIDs)
		q.Count(&revCount)
		if revCount > 0 {
			q.Select("COALESCE(AVG(rating), 0)").Scan(&avgRating)
		}
	}
	seller.TotalReview = int(revCount)
	if revCount > 0 {
		seller.Rating = math.Round(avgRating*100) / 100
	} else {
		seller.Rating = 0
	}
}

func settleCompletedOrderToFinance(order models.SellerOrder) {
	if order.Status != "Selesai" || order.TotalAmount <= 0 {
		return
	}
	refNo := "ORD-" + order.OrderNumber
	var existingTx models.SellerTransaction
	if err := config.DB.Where("reference_no = ? AND type = ?", refNo, "Penjualan").First(&existingTx).Error; err == nil {
		return
	}

	sellerID := strings.TrimSpace(order.SellerID)
	if sellerID == "" {
		sellerID = "usr-seller-fahda"
	}

	var seller models.Seller
	if err := config.DB.Where("id = ? OR LOWER(store_name) = LOWER(?)", sellerID, order.StoreName).First(&seller).Error; err == nil {
		sellerID = seller.ID
		config.DB.Model(&seller).Update("balance", seller.Balance+order.TotalAmount)
	}

	now := time.Now()
	tx := models.SellerTransaction{
		ID:          fmt.Sprintf("TX-ORD-%d", now.UnixNano()/1000000),
		SellerID:    sellerID,
		ReferenceNo: refNo,
		Date:        now.Format("02 Jan 2006, 15:04"),
		Type:        "Penjualan",
		Amount:      order.TotalAmount,
		Status:      "Berhasil",
		Description: fmt.Sprintf("Pencairan pesanan selesai %s - %s", order.OrderNumber, order.BuyerName),
		DateCreated: now,
	}
	config.DB.Create(&tx)
}

func GetSellerMe(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}
	hydrateSellerRealRating(seller)

	c.JSON(http.StatusOK, seller.ToUserProfile())
}

type SellerLoginInput struct {
	Identifier string `json:"identifier" binding:"required"`
	Password   string `json:"password" binding:"required"`
}

func SellerLogin(c *gin.Context) {
	var input SellerLoginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Input tidak valid: " + err.Error()})
		return
	}

	idTrim := strings.ToLower(strings.TrimSpace(input.Identifier))
	var seller models.Seller
	err := config.DB.Where("LOWER(email) = ? OR LOWER(phone) = ? OR LOWER(name) = ? OR id = ?", idTrim, idTrim, idTrim, idTrim).First(&seller).Error
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Email/Nomor HP atau kata sandi salah"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(seller.PasswordHash), []byte(input.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Kata sandi salah"})
		return
	}

	token, err := utils.GenerateToken(seller.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal membuat token autentikasi"})
		return
	}
	hydrateSellerRealRating(&seller)

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user":  seller.ToUserProfile(),
	})
}

type SellerRegisterInput struct {
	Name          string `json:"name" binding:"required"`
	Email         string `json:"email" binding:"required,email"`
	Phone         string `json:"phone" binding:"required"`
	StoreName     string `json:"storeName" binding:"required"`
	StoreAddress  string `json:"storeAddress"`
	OriginCityID  string `json:"originCityId"`
	Password      string `json:"password" binding:"required,min=8,max=72"`
	KtpNumber     string `json:"ktpNumber"`
	KtpImage      string `json:"ktpImage"`
	NpwpNumber    string `json:"npwpNumber"`
	NpwpImage     string `json:"npwpImage"`
	BankName      string `json:"bankName"`
	AccountNumber string `json:"accountNumber"`
	AccountHolder string `json:"accountHolder"`
}

func SellerRegister(c *gin.Context) {
	contentType := strings.ToLower(c.GetHeader("Content-Type"))
	isMultipart := strings.Contains(contentType, "multipart/form-data")

	var input SellerRegisterInput
	var ktpFileHeader *multipart.FileHeader
	var npwpFileHeader *multipart.FileHeader

	if isMultipart {
		input.Name = strings.TrimSpace(c.PostForm("name"))
		input.Email = strings.TrimSpace(c.PostForm("email"))
		input.Phone = strings.TrimSpace(c.PostForm("phone"))
		input.StoreName = strings.TrimSpace(c.PostForm("storeName"))
		input.StoreAddress = strings.TrimSpace(c.PostForm("storeAddress"))
		input.OriginCityID = strings.TrimSpace(c.PostForm("originCityId"))
		input.Password = c.PostForm("password")
		input.KtpNumber = strings.TrimSpace(c.PostForm("ktpNumber"))
		input.KtpImage = strings.TrimSpace(c.PostForm("ktpImage"))
		input.NpwpNumber = strings.TrimSpace(c.PostForm("npwpNumber"))
		input.NpwpImage = strings.TrimSpace(c.PostForm("npwpImage"))
		input.BankName = strings.TrimSpace(c.PostForm("bankName"))
		input.AccountNumber = strings.TrimSpace(c.PostForm("accountNumber"))
		input.AccountHolder = strings.TrimSpace(c.PostForm("accountHolder"))

		if f, err := c.FormFile("ktpFile"); err == nil {
			ktpFileHeader = f
		} else if f, err := c.FormFile("ktpImage"); err == nil {
			ktpFileHeader = f
		}
		if f, err := c.FormFile("npwpFile"); err == nil {
			npwpFileHeader = f
		} else if f, err := c.FormFile("npwpImage"); err == nil {
			npwpFileHeader = f
		}

		if input.Name == "" || input.Email == "" || input.Phone == "" || input.StoreName == "" || input.Password == "" {
			c.JSON(http.StatusBadRequest, gin.H{"message": "Input tidak lengkap: nama, email, nomor HP, nama toko, dan kata sandi wajib diisi"})
			return
		}
		if _, err := mail.ParseAddress(input.Email); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"message": "Format email toko tidak valid"})
			return
		}
		if pwdErr := utils.ValidatePasswordStrength(input.Password); pwdErr != "" {
			c.JSON(http.StatusBadRequest, gin.H{"message": pwdErr})
			return
		}
	} else {
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"message": "Input tidak lengkap: " + err.Error()})
			return
		}
		if pwdErr := utils.ValidatePasswordStrength(input.Password); pwdErr != "" {
			c.JSON(http.StatusBadRequest, gin.H{"message": pwdErr})
			return
		}
	}

	if strings.TrimSpace(input.StoreAddress) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Alamat gudang asal pengiriman wajib diisi"})
		return
	}
	if strings.TrimSpace(input.KtpNumber) == "" || strings.TrimSpace(input.NpwpNumber) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Nomor KTP (NIK) dan nomor NPWP wajib diisi"})
		return
	}
	if ktpFileHeader == nil && strings.TrimSpace(input.KtpImage) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Foto KTP pemilik toko wajib diunggah"})
		return
	}
	if npwpFileHeader == nil && strings.TrimSpace(input.NpwpImage) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Foto NPWP pemilik/toko wajib diunggah"})
		return
	}

	var existing models.Seller
	if err := config.DB.Where("LOWER(email) = ?", strings.ToLower(input.Email)).First(&existing).Error; err == nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Email toko sudah terdaftar"})
		return
	}

	if ktpFileHeader != nil {
		savedKtp, statusCode, errMsg := saveUploadedImage(c, ktpFileHeader, "ktp")
		if errMsg != "" {
			c.JSON(statusCode, gin.H{"message": "Foto KTP tidak valid: " + errMsg})
			return
		}
		input.KtpImage = savedKtp
	}
	if npwpFileHeader != nil {
		savedNpwp, statusCode, errMsg := saveUploadedImage(c, npwpFileHeader, "npwp")
		if errMsg != "" {
			c.JSON(statusCode, gin.H{"message": "Foto NPWP tidak valid: " + errMsg})
			return
		}
		input.NpwpImage = savedNpwp
	}

	pwd := input.Password
	hashed, hashErr := bcrypt.GenerateFromPassword([]byte(pwd), bcrypt.DefaultCost)
	if hashErr != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid password"})
		return
	}

	bankName := strings.TrimSpace(input.BankName)
	accountNo := strings.TrimSpace(input.AccountNumber)
	accountHolder := strings.TrimSpace(input.AccountHolder)
	if (bankName != "" || accountNo != "") && accountHolder == "" {
		accountHolder = strings.ToUpper(strings.TrimSpace(input.Name))
	}

	now := time.Now()
	newSeller := models.Seller{
		ID:                fmt.Sprintf("usr-seller-%d", now.Unix()),
		Name:              input.Name,
		Email:             strings.ToLower(input.Email),
		Phone:             input.Phone,
		PasswordHash:      string(hashed),
		Role:              "seller",
		StoreName:         input.StoreName,
		StoreID:           fmt.Sprintf("ID-AGRO-%d", 1000+rand.Intn(9000)),
		Status:            "Menunggu Verifikasi",
		Avatar:            "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
		StoreAddress:      strings.TrimSpace(input.StoreAddress),
		OriginCityID:      strings.TrimSpace(input.OriginCityID),
		JoinedDate:        now.Format("January 2006"),
		KtpNumber:         strings.TrimSpace(input.KtpNumber),
		KtpImage:          strings.TrimSpace(input.KtpImage),
		NpwpNumber:        strings.TrimSpace(input.NpwpNumber),
		NpwpImage:         strings.TrimSpace(input.NpwpImage),
		Rating:            5.0,
		TotalReview:       0,
		Balance:           0,
		BankName:          bankName,
		BankAccountNo:     accountNo,
		BankAccountHolder: accountHolder,
	}

	if err := config.DB.Create(&newSeller).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal mendaftarkan toko seller"})
		return
	}

	token, err := utils.GenerateToken(newSeller.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Token generation failed"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"token": token,
		"user":  newSeller.ToUserProfile(),
	})
}

type UpdateSellerProfileInput struct {
	Name         *string             `json:"name"`
	Phone        *string             `json:"phone"`
	StoreName    *string             `json:"storeName"`
	StoreAddress *string             `json:"storeAddress"`
	OriginCityID *string             `json:"originCityId"`
	Avatar       *string             `json:"avatar"`
	KtpNumber    *string             `json:"ktpNumber"`
	KtpImage     *string             `json:"ktpImage"`
	NpwpNumber   *string             `json:"npwpNumber"`
	NpwpImage    *string             `json:"npwpImage"`
	BankAccount  *models.BankAccount `json:"bankAccount"`
}

func UpdateSellerProfile(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}

	var input UpdateSellerProfileInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}

	oldName := seller.Name
	oldStoreName := seller.StoreName

	if input.Name != nil {
		seller.Name = *input.Name
	}
	if input.Phone != nil {
		seller.Phone = *input.Phone
	}
	if input.StoreName != nil {
		seller.StoreName = *input.StoreName
	}
	if input.StoreAddress != nil {
		trimmedAddr := strings.TrimSpace(*input.StoreAddress)
		if trimmedAddr == "" {
			c.JSON(http.StatusBadRequest, gin.H{"message": "Alamat gudang asal pengiriman tidak boleh kosong"})
			return
		}
		seller.StoreAddress = trimmedAddr
	}
	if input.OriginCityID != nil {
		seller.OriginCityID = strings.TrimSpace(*input.OriginCityID)
	}
	if input.Avatar != nil {
		seller.Avatar = *input.Avatar
	}
	legalDocsUpdated := false
	if input.KtpNumber != nil {
		next := strings.TrimSpace(*input.KtpNumber)
		if next != seller.KtpNumber {
			seller.KtpNumber = next
			legalDocsUpdated = true
		}
	}
	if input.KtpImage != nil {
		next := strings.TrimSpace(*input.KtpImage)
		if next != seller.KtpImage {
			seller.KtpImage = next
			legalDocsUpdated = true
		}
	}
	if input.NpwpNumber != nil {
		next := strings.TrimSpace(*input.NpwpNumber)
		if next != seller.NpwpNumber {
			seller.NpwpNumber = next
			legalDocsUpdated = true
		}
	}
	if input.NpwpImage != nil {
		next := strings.TrimSpace(*input.NpwpImage)
		if next != seller.NpwpImage {
			seller.NpwpImage = next
			legalDocsUpdated = true
		}
	}
	if legalDocsUpdated && seller.Status != "Akun Ditangguhkan" {
		seller.Status = "Menunggu Verifikasi"
		seller.VerificationNote = ""
		seller.VerifiedAt = nil
	}
	if input.BankAccount != nil {
		bankName := strings.TrimSpace(input.BankAccount.BankName)
		accNo := strings.TrimSpace(input.BankAccount.AccountNumber)
		accHolder := strings.TrimSpace(input.BankAccount.AccountHolder)
		if bankName == "" || accNo == "" || accHolder == "" {
			c.JSON(http.StatusBadRequest, gin.H{"message": "Nama bank, nomor rekening, dan nama pemilik rekening wajib diisi lengkap"})
			return
		}
		seller.BankName = bankName
		seller.BankAccountNo = accNo
		seller.BankAccountHolder = accHolder
	}

	if err := config.DB.Save(seller).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui profil toko"})
		return
	}

	if seller.Name != oldName || seller.StoreName != oldStoreName {
		config.DB.Model(&models.SellerProduct{}).
			Where("LOWER(store_name) = LOWER(?) OR LOWER(seller_name) = LOWER(?)", oldStoreName, oldName).
			Updates(map[string]interface{}{
				"store_name":  seller.StoreName,
				"seller_name": seller.Name,
			})
		config.DB.Model(&models.SellerOrder{}).
			Where("seller_id = ?", seller.ID).
			Update("store_name", seller.StoreName)
		config.DB.Model(&models.Promotion{}).
			Where("seller_id = ?", seller.ID).
			Update("store_name", seller.StoreName)
	}

	c.JSON(http.StatusOK, seller.ToUserProfile())
}

// ── Seller Orders ───────────────────────────────────────────────────────────

func hydrateOrderBuyerAvatar(order *models.SellerOrder) {
	if order == nil {
		return
	}
	av, _, _ := resolveBuyerInfo("", order.BuyerName, order.BuyerAvatar)
	if av == "" && strings.TrimSpace(order.BuyerPhone) != "" {
		var u models.User
		if err := config.DB.Where("phone = ?", strings.TrimSpace(order.BuyerPhone)).First(&u).Error; err == nil && strings.TrimSpace(u.Avatar) != "" {
			av, _, _ = resolveBuyerInfo(u.ID, order.BuyerName, u.Avatar)
		}
	}
	if av != "" && av != order.BuyerAvatar {
		order.BuyerAvatar = av
	}
}

func GetSellerOrders(c *gin.Context) {
	var orders []models.SellerOrder
	query := config.DB.Model(&models.SellerOrder{}).Preload("Items")

	if strings.Contains(c.FullPath(), "/seller/orders") {
		if seller := resolveOptionalAuthenticatedSeller(c); seller != nil {
			query = query.Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName)
		} else if !isAdminRequest(c) {
			c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
			return
		}
	} else if !isAdminRequest(c) {
		buyerUID := resolveBuyerUserIDFromContext(c)
		if buyerUID == "" {
			c.JSON(http.StatusOK, []models.SellerOrder{})
			return
		}
		query = query.Where("buyer_id = ?", buyerUID)
	}

	if search := c.Query("search"); search != "" {
		q := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(order_number) LIKE ? OR LOWER(buyer_name) LIKE ? OR LOWER(buyer_phone) LIKE ?", q, q, q)
	}

	if status := c.Query("status"); status != "" && status != "all" {
		statusMap := map[string]string{
			"unpaid":     "Menunggu Pembayaran",
			"processing": "Diproses",
			"shipped":    "Dikirim",
			"completed":  "Selesai",
			"cancelled":  "Dibatalkan",
		}
		if mapped, ok := statusMap[strings.ToLower(status)]; ok {
			query = query.Where("status = ?", mapped)
		} else {
			query = query.Where("LOWER(status) = LOWER(?)", status)
		}
	}

	query = query.Order("date_created DESC")

	if err := query.Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat pesanan seller"})
		return
	}

	for i := range orders {
		hydrateOrderBuyerAvatar(&orders[i])
	}

	c.JSON(http.StatusOK, orders)
}

func GetSellerOrderByID(c *gin.Context) {
	id := c.Param("id")
	var order models.SellerOrder
	if err := config.DB.Preload("Items").Where("id = ? OR order_number = ?", id, id).First(&order).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "Pesanan tidak ditemukan"})
		return
	}
	if strings.Contains(c.FullPath(), "/seller/orders") {
		if seller := resolveOptionalAuthenticatedSeller(c); seller != nil && !sellerOwnsOrder(seller, order) {
			c.JSON(http.StatusForbidden, gin.H{"message": "Anda tidak memiliki akses ke pesanan toko lain"})
			return
		}
	}
	hydrateOrderBuyerAvatar(&order)

	c.JSON(http.StatusOK, order)
}

type UpdateOrderStatusInput struct {
	Status         string `json:"status" binding:"required"`
	TrackingNumber string `json:"trackingNumber"`
	Note           string `json:"note"`
}

type apiOrderError struct {
	statusCode int
	message    string
}

func (e *apiOrderError) Error() string {
	return e.message
}

func UpdateSellerOrderStatus(c *gin.Context) {
	id := c.Param("id")
	callerSeller := resolveOptionalAuthenticatedSeller(c)
	isSellerScope := strings.Contains(c.FullPath(), "/seller/orders")

	var input UpdateOrderStatusInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Status tidak valid"})
		return
	}

	var order models.SellerOrder
	var prevStatus string

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Preload("Items").
			Where("id = ? OR order_number = ?", id, id).
			First(&order).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return &apiOrderError{statusCode: http.StatusNotFound, message: "Pesanan tidak ditemukan"}
			}
			return err
		}

		if isSellerScope && callerSeller != nil && !sellerOwnsOrder(callerSeller, order) {
			return &apiOrderError{
				statusCode: http.StatusForbidden,
				message:    "Anda tidak memiliki akses untuk mengubah pesanan toko lain",
			}
		}

		prevStatus = order.Status
		if input.Status == "Dibatalkan" && (prevStatus == "Dikirim" || prevStatus == "Selesai") {
			return &apiOrderError{
				statusCode: http.StatusBadRequest,
				message:    "Pesanan yang sudah dikirim atau selesai tidak dapat dibatalkan",
			}
		}
		if prevStatus == "Dibatalkan" && input.Status != "Dibatalkan" {
			return &apiOrderError{
				statusCode: http.StatusBadRequest,
				message:    "Pesanan yang sudah dibatalkan tidak dapat diubah kembali",
			}
		}

		order.Status = input.Status
		if input.TrackingNumber != "" {
			order.TrackingNumber = input.TrackingNumber
		}
		if input.Note != "" {
			order.Note = input.Note
		}
		if input.Status == "Selesai" && order.PaymentStatus != "Dibatalkan" {
			order.PaymentStatus = "Lunas"
		} else if input.Status == "Dibatalkan" && order.PaymentStatus != "Lunas" {
			order.PaymentStatus = "Dibatalkan"
		}

		if err := tx.Save(&order).Error; err != nil {
			return err
		}

		// Kembalikan stok produk jika status baru berubah menjadi Dibatalkan
		if input.Status == "Dibatalkan" && prevStatus != "Dibatalkan" {
			if err := restoreOrderStockTx(tx, order.Items); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		var apiErr *apiOrderError
		if errors.As(err, &apiErr) {
			c.JSON(apiErr.statusCode, gin.H{"message": apiErr.message})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memperbarui status pesanan"})
		return
	}

	if input.Status == "Selesai" && prevStatus != "Selesai" {
		settleCompletedOrderToFinance(order)
	}

	c.JSON(http.StatusOK, order)
}

func restoreOrderStock(items []models.SellerOrderItem) {
	_ = restoreOrderStockTx(config.DB, items)
}

func restoreOrderStockTx(tx *gorm.DB, items []models.SellerOrderItem) error {
	for _, itm := range items {
		if itm.ProductID != "" || itm.ProductName != "" {
			var prod models.SellerProduct
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("id = ? OR LOWER(name) = LOWER(?)", itm.ProductID, itm.ProductName).
				First(&prod).Error; err == nil {
				newStock := prod.Stock + itm.Quantity
				newSold := prod.SoldCount - itm.Quantity
				if newSold < 0 {
					newSold = 0
				}
				newProdStatus := prod.Status
				if newStock > prod.MinStockAlert {
					newProdStatus = "Aktif"
				} else if newStock > 0 {
					newProdStatus = "Stok Menipis"
				}
				if err := tx.Model(&prod).Updates(map[string]interface{}{
					"stock":      newStock,
					"status":     newProdStatus,
					"sold_count": newSold,
				}).Error; err != nil {
					return err
				}
			}
		}
	}
	return nil
}

type CreateOrderItemInput struct {
	ProductID    string  `json:"productId"`
	ProductName  string  `json:"productName"`
	Category     string  `json:"category"`
	Quantity     int     `json:"quantity"`
	UnitPrice    float64 `json:"unitPrice"`
	Subtotal     float64 `json:"subtotal"`
	ProductImage string  `json:"productImage"`
	Unit         string  `json:"unit"`
	Variant      string  `json:"variant"`
}

type CreateOrderInput struct {
	ID                 string                 `json:"id"`
	OrderNumber        string                 `json:"orderNumber"`
	SellerID           string                 `json:"sellerId"`
	StoreName          string                 `json:"storeName"`
	BuyerName          string                 `json:"buyerName"`
	BuyerPhone         string                 `json:"buyerPhone"`
	BuyerAddress       string                 `json:"buyerAddress"`
	Status             string                 `json:"status"`
	TotalAmount        float64                `json:"totalAmount"`
	DiscountAmount     float64                `json:"discountAmount"`
	DiscountAmountSnk  float64                `json:"discount_amount"`
	PromoID            string                 `json:"promoId"`
	PromoIDSnk         string                 `json:"promo_id"`
	PromoCode          string                 `json:"promoCode"`
	PromoCodeSnk       string                 `json:"promo_code"`
	ShippingFee        float64                `json:"shippingFee"`
	ShippingCost       float64                `json:"shipping_cost"`
	ServiceFee         float64                `json:"serviceFee"`
	ServiceFeeSnk      float64                `json:"service_fee"`
	Courier            string                 `json:"courier"`
	ShippingService    string                 `json:"shippingService"`
	ShippingServiceSnk string                 `json:"shipping_service"`
	DestinationCityID  string                 `json:"destinationCityId"`
	DestinationCitySnk string                 `json:"destination_city_id"`
	TrackingNumber     string                 `json:"trackingNumber"`
	PaymentMethod      string                 `json:"paymentMethod"`
	PaymentStatus      string                 `json:"paymentStatus"`
	Note               string                 `json:"note"`
	Items              []CreateOrderItemInput `json:"items"`
}

func CreateOrder(c *gin.Context) {
	var input CreateOrderInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if len(input.Items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Daftar produk pesanan tidak boleh kosong"})
		return
	}
	for _, itm := range input.Items {
		if itm.Quantity <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Jumlah produk harus lebih dari 0"})
			return
		}
	}

	orderID := input.ID
	if orderID == "" {
		orderID = fmt.Sprintf("PT-ORD-%d", time.Now().UnixMilli()%1000000)
	}

	orderNumber := input.OrderNumber
	if orderNumber == "" {
		orderNumber = orderID
	}

	sellerID := strings.TrimSpace(input.SellerID)
	storeName := strings.TrimSpace(input.StoreName)

	buyerName := input.BuyerName
	if buyerName == "" {
		buyerName = "Petani Pengguna"
	}

	status := input.Status
	if status == "" {
		if strings.Contains(strings.ToLower(input.PaymentMethod), "cod") {
			status = "Diproses"
		} else {
			status = "Menunggu Pembayaran"
		}
	}

	shippingFee := input.ShippingFee
	if shippingFee <= 0 && input.ShippingCost > 0 {
		shippingFee = input.ShippingCost
	}
	if shippingFee < 0 {
		shippingFee = 0
	}

	serviceFee := input.ServiceFee
	if serviceFee <= 0 && input.ServiceFeeSnk > 0 {
		serviceFee = input.ServiceFeeSnk
	}
	if serviceFee < 0 {
		serviceFee = 0
	}
	if serviceFee > 10000 {
		serviceFee = 10000
	}

	shippingService := strings.TrimSpace(input.ShippingService)
	if shippingService == "" {
		shippingService = strings.TrimSpace(input.ShippingServiceSnk)
	}

	destCityID := strings.TrimSpace(input.DestinationCityID)
	if destCityID == "" {
		destCityID = strings.TrimSpace(input.DestinationCitySnk)
	}

	courierLabel := strings.TrimSpace(input.Courier)
	if courierLabel != "" && shippingService != "" && !strings.Contains(strings.ToLower(courierLabel), strings.ToLower(shippingService)) {
		courierLabel = courierLabel + " " + shippingService
	}

	paymentStatus := strings.TrimSpace(input.PaymentStatus)
	if paymentStatus == "" {
		if status == "Diproses" && strings.Contains(strings.ToLower(input.PaymentMethod), "cod") {
			paymentStatus = "Belum Dibayar (Bayar di Tempat)"
		} else if status == "Menunggu Pembayaran" {
			paymentStatus = "Menunggu Pembayaran"
		} else {
			paymentStatus = "Belum Dibayar"
		}
	}

	wibLoc := time.FixedZone("WIB", 7*3600)
	now := time.Now().In(wibLoc)
	buyerUID := resolveBuyerUserIDFromContext(c)
	promoID := strings.TrimSpace(input.PromoID)
	if promoID == "" {
		promoID = strings.TrimSpace(input.PromoIDSnk)
	}
	promoCode := strings.ToUpper(strings.TrimSpace(input.PromoCode))
	if promoCode == "" {
		promoCode = strings.ToUpper(strings.TrimSpace(input.PromoCodeSnk))
	}

	order := models.SellerOrder{
		ID:                orderID,
		OrderNumber:       orderNumber,
		SellerID:          sellerID,
		BuyerID:           buyerUID,
		StoreName:         storeName,
		BuyerName:         buyerName,
		BuyerPhone:        input.BuyerPhone,
		BuyerAddress:      input.BuyerAddress,
		Status:            status,
		TotalAmount:       0,
		DiscountAmount:    0,
		PromoID:           "",
		PromoCode:         "",
		ShippingFee:       shippingFee,
		ServiceFee:        serviceFee,
		Courier:           courierLabel,
		ShippingService:   shippingService,
		DestinationCityID: destCityID,
		TrackingNumber:    input.TrackingNumber,
		PaymentMethod:     input.PaymentMethod,
		PaymentStatus:     paymentStatus,
		Note:              input.Note,
		CreatedAt:         now.Format("2006-01-02 15:04"),
		DateCreated:       now,
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var items []models.SellerOrderItem
		var computedTotal float64
		var itemCategories []string

		for _, itm := range input.Items {
			var prod models.SellerProduct
			if itm.ProductID == "" && itm.ProductName == "" {
				return &apiOrderError{statusCode: http.StatusBadRequest, message: "Identitas produk pesanan tidak lengkap"}
			}
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("id = ? OR LOWER(name) = LOWER(?)", itm.ProductID, itm.ProductName).
				First(&prod).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return &apiOrderError{
						statusCode: http.StatusBadRequest,
						message:    fmt.Sprintf("Produk '%s' tidak ditemukan", itm.ProductName),
					}
				}
				return err
			}

			if prod.Stock < itm.Quantity {
				return &apiOrderError{
					statusCode: http.StatusBadRequest,
					message:    fmt.Sprintf("Stok produk %s tidak mencukupi (tersedia %d)", prod.Name, prod.Stock),
				}
			}

			unitPrice := prod.Price
			if unitPrice <= 0 {
				unitPrice = itm.UnitPrice
			}
			if unitPrice < 0 {
				unitPrice = 0
			}
			sub := float64(itm.Quantity) * unitPrice
			computedTotal += sub

			cat := strings.TrimSpace(itm.Category)
			if cat == "" {
				cat = strings.TrimSpace(prod.Category)
			}
			if cat != "" {
				itemCategories = append(itemCategories, cat)
			}

			unit := itm.Unit
			if unit == "" {
				if itm.Variant != "" {
					unit = itm.Variant
				} else if prod.Unit != "" {
					unit = prod.Unit
				} else {
					unit = "Pcs"
				}
			}

			prodImg := itm.ProductImage
			if prodImg == "" {
				prodImg = prod.Image
			}

			if order.StoreName == "" && prod.StoreName != "" {
				order.StoreName = prod.StoreName
			}

			itemModel := models.SellerOrderItem{
				OrderID:      orderID,
				ProductID:    prod.ID,
				ProductName:  prod.Name,
				Category:     cat,
				Quantity:     itm.Quantity,
				UnitPrice:    unitPrice,
				Subtotal:     sub,
				ProductImage: prodImg,
				Unit:         unit,
			}

			newStock := prod.Stock - itm.Quantity
			newStatus := prod.Status
			if newStock == 0 {
				newStatus = "Habis"
			} else if newStock <= prod.MinStockAlert {
				newStatus = "Stok Menipis"
			}
			if err := tx.Model(&prod).Updates(map[string]interface{}{
				"stock":      newStock,
				"status":     newStatus,
				"sold_count": prod.SoldCount + itm.Quantity,
			}).Error; err != nil {
				return err
			}

			items = append(items, itemModel)
		}

		// Lengkapi SellerID dari StoreName jika belum terisi dan pastikan toko sudah terverifikasi
		var targetSeller models.Seller
		if order.SellerID != "" {
			_ = tx.Where("id = ? OR store_id = ?", order.SellerID, order.SellerID).First(&targetSeller).Error
		}
		if targetSeller.ID == "" && order.StoreName != "" {
			if err := tx.Where("LOWER(store_name) = LOWER(?)", order.StoreName).First(&targetSeller).Error; err == nil {
				order.SellerID = targetSeller.ID
			}
		}
		if order.SellerID == "" {
			var firstSeller models.Seller
			if err := tx.Where("status = ?", "Seller Terverifikasi").Order("created_at ASC").First(&firstSeller).Error; err == nil {
				targetSeller = firstSeller
				order.SellerID = firstSeller.ID
				if order.StoreName == "" {
					order.StoreName = firstSeller.StoreName
				}
			}
		}
		if targetSeller.ID != "" && !isSellerVerified(&targetSeller) {
			return &apiOrderError{
				statusCode: http.StatusForbidden,
				message:    fmt.Sprintf("Toko %s belum terverifikasi Admin sehingga belum dapat menerima pesanan", targetSeller.StoreName),
			}
		}

		// Validasi & terapkan promosi toko di server
		if promoID != "" || promoCode != "" {
			var promo models.Promotion
			lookup := promoID
			if lookup == "" {
				lookup = promoCode
			}
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("id = ? OR LOWER(code) = LOWER(?)", lookup, lookup).
				First(&promo).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return &apiOrderError{statusCode: http.StatusBadRequest, message: "Kode promo tidak ditemukan"}
				}
				return err
			}

			if !strings.EqualFold(promo.Status, "Aktif") {
				return &apiOrderError{statusCode: http.StatusBadRequest, message: "Kode promo sudah tidak berlaku"}
			}
			if okWindow, reason := isPromotionWithinDateWindow(promo, now); !okWindow {
				if reason == "" {
					reason = "Kode promo sudah tidak berlaku"
				}
				return &apiOrderError{statusCode: http.StatusBadRequest, message: reason}
			}
			if promo.UsedCount >= promo.TotalQuota {
				return &apiOrderError{statusCode: http.StatusBadRequest, message: "Kuota kode promo sudah habis"}
			}
			if computedTotal < promo.MinPurchase {
				return &apiOrderError{
					statusCode: http.StatusBadRequest,
					message:    fmt.Sprintf("Minimum pembelian promo adalah Rp %.0f", promo.MinPurchase),
				}
			}
			if promo.SellerID != "" && order.SellerID != "" && promo.SellerID != order.SellerID {
				return &apiOrderError{statusCode: http.StatusBadRequest, message: "Kode promo tidak berlaku untuk toko ini"}
			}
			if !promoCategoryMatches(promo.TargetCategory, itemCategories) {
				return &apiOrderError{statusCode: http.StatusBadRequest, message: "Kode promo tidak berlaku untuk kategori produk ini"}
			}

			calcDisc := computePromoDiscount(promo, computedTotal)
			order.DiscountAmount = calcDisc
			order.PromoID = promo.ID
			order.PromoCode = promo.Code
			newUsed := promo.UsedCount + 1
			promoUpdates := map[string]interface{}{"used_count": newUsed}
			if newUsed >= promo.TotalQuota {
				promoUpdates["status"] = "Berakhir"
			}
			if err := tx.Model(&promo).Updates(promoUpdates).Error; err != nil {
				return err
			}
		}

		expectedTotal := computedTotal - order.DiscountAmount + order.ShippingFee + order.ServiceFee
		if expectedTotal < 0 {
			expectedTotal = 0
		}
		order.TotalAmount = expectedTotal
		order.Items = items

		hydrateOrderBuyerAvatar(&order)

		if err := tx.Create(&order).Error; err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		var apiErr *apiOrderError
		if errors.As(err, &apiErr) {
			c.JSON(apiErr.statusCode, gin.H{"error": apiErr.message})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan pesanan: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Pesanan berhasil dibuat",
		"data":    order,
	})
}

func CancelOrder(c *gin.Context) {
	id := c.Param("id")
	callerSeller := resolveOptionalAuthenticatedSeller(c)
	isSellerScope := strings.Contains(c.FullPath(), "/seller/orders")

	var cancelInput struct {
		Reason string `json:"reason"`
		Note   string `json:"note"`
	}
	_ = c.ShouldBindJSON(&cancelInput)

	var order models.SellerOrder
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Preload("Items").
			Where("id = ? OR order_number = ?", id, id).
			First(&order).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return &apiOrderError{statusCode: http.StatusNotFound, message: "Pesanan tidak ditemukan"}
			}
			return err
		}

		if isSellerScope && callerSeller != nil && !sellerOwnsOrder(callerSeller, order) {
			return &apiOrderError{
				statusCode: http.StatusForbidden,
				message:    "Anda tidak memiliki akses untuk membatalkan pesanan toko lain",
			}
		}

		prevStatus := order.Status
		if prevStatus == "Dikirim" || prevStatus == "Selesai" {
			return &apiOrderError{
				statusCode: http.StatusBadRequest,
				message:    "Pesanan yang sudah dikirim atau selesai tidak dapat dibatalkan",
			}
		}

		order.Status = "Dibatalkan"
		if order.PaymentStatus != "Lunas" {
			order.PaymentStatus = "Dibatalkan"
		}
		if cancelInput.Note != "" {
			order.Note = cancelInput.Note
		} else if cancelInput.Reason != "" {
			order.Note = cancelInput.Reason
		}
		if err := tx.Save(&order).Error; err != nil {
			return err
		}

		// Kembalikan stok produk jika baru dibatalkan
		if prevStatus != "Dibatalkan" {
			if err := restoreOrderStockTx(tx, order.Items); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		var apiErr *apiOrderError
		if errors.As(err, &apiErr) {
			c.JSON(apiErr.statusCode, gin.H{"message": apiErr.message, "error": apiErr.message})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal membatalkan pesanan", "error": "Gagal membatalkan pesanan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Pesanan berhasil dibatalkan",
		"data":    order,
	})
}

// ── Seller Finance ──────────────────────────────────────────────────────────

func GetSellerFinanceSummary(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}
	balance := seller.Balance

	var totalWithdrawn float64
	txWithdrawQ := config.DB.Model(&models.SellerTransaction{}).
		Where("type = ? AND status = ? AND seller_id = ?", "Pencairan", "Berhasil", seller.ID)
	txWithdrawQ.Select("COALESCE(ABS(SUM(amount)), 0)").Scan(&totalWithdrawn)

	var monthlyRevenue float64
	now := time.Now()
	monthStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	orderRevQ := config.DB.Model(&models.SellerOrder{}).
		Where("status != ? AND (LOWER(payment_status) = ? OR status = ?) AND date_created >= ?", "Dibatalkan", "lunas", "Selesai", monthStart).
		Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName)
	orderRevQ.Select("COALESCE(SUM(total_amount), 0)").Scan(&monthlyRevenue)

	var pendingBalance float64
	pendingQ := config.DB.Model(&models.SellerOrder{}).
		Where("status IN ?", []string{"Diproses", "Dikirim"}).
		Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName)
	pendingQ.Select("COALESCE(SUM(total_amount), 0)").Scan(&pendingBalance)

	c.JSON(http.StatusOK, gin.H{
		"availableBalance": balance,
		"monthlyRevenue":   monthlyRevenue,
		"pendingBalance":   pendingBalance,
		"totalWithdrawn":   totalWithdrawn,
	})
}

func GetSellerTransactions(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}

	var txs []models.SellerTransaction
	query := config.DB.Model(&models.SellerTransaction{}).
		Where("seller_id = ?", seller.ID).
		Order("date_created DESC")

	if err := query.Find(&txs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "Gagal memuat mutasi transaksi"})
		return
	}

	c.JSON(http.StatusOK, txs)
}

type WithdrawInput struct {
	Amount      float64 `json:"amount" binding:"required,gt=0"`
	BankDetails string  `json:"bankDetails" binding:"required"`
}

func WithdrawSellerBalance(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}

	var input WithdrawInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Jumlah penarikan tidak valid"})
		return
	}

	if strings.TrimSpace(seller.BankName) == "" || strings.TrimSpace(seller.BankAccountNo) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Rekening pencairan belum diatur. Silakan lengkapi rekening bank Anda di Profil atau Keuangan."})
		return
	}

	if input.Amount > seller.Balance {
		c.JSON(http.StatusBadRequest, gin.H{"message": "Jumlah penarikan melebihi saldo tersedia"})
		return
	}

	bankTarget := fmt.Sprintf("%s (%s)", seller.BankName, seller.BankAccountNo)
	if strings.TrimSpace(seller.BankAccountHolder) != "" {
		bankTarget = fmt.Sprintf("%s a.n. %s", bankTarget, seller.BankAccountHolder)
	}

	now := time.Now()
	newTx := models.SellerTransaction{
		ID:          fmt.Sprintf("TX-%d", now.UnixNano()/1000000),
		SellerID:    seller.ID,
		ReferenceNo: fmt.Sprintf("WD-%d", 100000+rand.Intn(900000)),
		Date:        now.Format("02 Jan 2006, 15:04"),
		Type:        "Pencairan",
		Amount:      -input.Amount,
		Status:      "Berhasil",
		Description: fmt.Sprintf("Penarikan saldo ke Rekening %s", bankTarget),
		DateCreated: now,
	}

	seller.Balance -= input.Amount
	config.DB.Save(seller)
	config.DB.Create(&newTx)

	c.JSON(http.StatusCreated, newTx)
}

// ── Seller Analytics ────────────────────────────────────────────────────────

func GetSellerAnalytics(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}

	type TopProductMetric struct {
		ID        string  `json:"id"`
		Name      string  `json:"name"`
		Category  string  `json:"category"`
		SoldCount int     `json:"soldCount"`
		Revenue   float64 `json:"revenue"`
		Growth    float64 `json:"growth"`
	}

	// 1. Pesanan aktual (non-cancelled) dari database beserta item produknya
	var orders []models.SellerOrder
	ordQ := config.DB.Model(&models.SellerOrder{}).Preload("Items").Where("status != ?", "Dibatalkan")
	if seller != nil {
		ordQ = ordQ.Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName)
	}
	ordQ.Find(&orders)

	// 2. Agregasi produk terjual langsung dari item pesanan agar akurat walau nama toko berubah
	soldMap := make(map[string]*TopProductMetric)
	totalProductsSold := 0
	for _, o := range orders {
		for _, itm := range o.Items {
			key := strings.TrimSpace(itm.ProductID)
			if key == "" {
				key = "name:" + strings.ToLower(strings.TrimSpace(itm.ProductName))
			}
			entry, exists := soldMap[key]
			if !exists {
				cat := strings.TrimSpace(itm.Category)
				if cat == "" {
					cat = "Produk"
				}
				entry = &TopProductMetric{
					ID:       itm.ProductID,
					Name:     itm.ProductName,
					Category: cat,
				}
				soldMap[key] = entry
			}
			entry.SoldCount += itm.Quantity
			sub := itm.Subtotal
			if sub <= 0 {
				sub = float64(itm.Quantity) * itm.UnitPrice
			}
			entry.Revenue += sub
			totalProductsSold += itm.Quantity
		}
	}

	topMetrics := make([]TopProductMetric, 0, len(soldMap))
	for _, entry := range soldMap {
		topMetrics = append(topMetrics, *entry)
	}
	sort.Slice(topMetrics, func(i, j int) bool {
		if topMetrics[i].SoldCount != topMetrics[j].SoldCount {
			return topMetrics[i].SoldCount > topMetrics[j].SoldCount
		}
		return topMetrics[i].Revenue > topMetrics[j].Revenue
	})

	// Fallback ke katalog produk jika belum ada item pesanan tercatat
	if len(topMetrics) == 0 {
		var products []models.SellerProduct
		prodQ := config.DB.Model(&models.SellerProduct{}).
			Where("LOWER(store_name) = LOWER(?) OR LOWER(seller_name) = LOWER(?)", seller.StoreName, seller.Name)
		prodQ.Where("sold_count > 0").Order("sold_count DESC").Find(&products)
		for _, p := range products {
			topMetrics = append(topMetrics, TopProductMetric{
				ID:        p.ID,
				Name:      p.Name,
				Category:  p.Category,
				SoldCount: p.SoldCount,
				Revenue:   float64(p.SoldCount) * p.Price,
				Growth:    0,
			})
			totalProductsSold += p.SoldCount
		}
	}

	var totalRevenue float64
	for _, o := range orders {
		totalRevenue += o.TotalAmount
	}
	totalOrders := len(orders)
	avgOrderValue := 0.0
	if totalOrders > 0 {
		avgOrderValue = math.Round(totalRevenue / float64(totalOrders))
	}

	now := time.Now()
	monthNames := []string{"", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"}

	// Daily data (7 hari terakhir)
	dailyData := make([]gin.H, 0, 7)
	for offset := 6; offset >= 0; offset-- {
		day := now.AddDate(0, 0, -offset)
		dayStart := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, day.Location())
		dayEnd := dayStart.AddDate(0, 0, 1)
		var rev float64
		var cnt int
		for _, o := range orders {
			if !o.DateCreated.Before(dayStart) && o.DateCreated.Before(dayEnd) {
				rev += o.TotalAmount
				cnt++
			}
		}
		label := fmt.Sprintf("%02d %s", day.Day(), monthNames[int(day.Month())])
		dailyData = append(dailyData, gin.H{
			"date":       label,
			"penjualan":  rev,
			"pesanan":    cnt,
			"pengunjung": 0,
		})
	}

	// Weekly data (4 minggu terakhir)
	weeklyData := make([]gin.H, 0, 4)
	for w := 3; w >= 0; w-- {
		endDay := time.Date(now.Year(), now.Month(), now.Day(), 23, 59, 59, 0, now.Location()).AddDate(0, 0, -w*7)
		startDay := endDay.AddDate(0, 0, -6)
		startDay = time.Date(startDay.Year(), startDay.Month(), startDay.Day(), 0, 0, 0, 0, now.Location())
		var rev float64
		var cnt int
		for _, o := range orders {
			if !o.DateCreated.Before(startDay) && !o.DateCreated.After(endDay) {
				rev += o.TotalAmount
				cnt++
			}
		}
		weeklyData = append(weeklyData, gin.H{
			"week":       fmt.Sprintf("Minggu %d", 4-w),
			"penjualan":  rev,
			"pesanan":    cnt,
			"pengunjung": 0,
		})
	}

	// Monthly data (6 bulan terakhir)
	monthlyData := make([]gin.H, 0, 6)
	for m := 5; m >= 0; m-- {
		targetMonth := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location()).AddDate(0, -m, 0)
		nextMonth := targetMonth.AddDate(0, 1, 0)
		var rev float64
		var cnt int
		for _, o := range orders {
			if !o.DateCreated.Before(targetMonth) && o.DateCreated.Before(nextMonth) {
				rev += o.TotalAmount
				cnt++
			}
		}
		monthlyData = append(monthlyData, gin.H{
			"month":      monthNames[int(targetMonth.Month())],
			"penjualan":  rev,
			"pesanan":    cnt,
			"pengunjung": 0,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"summary": gin.H{
			"totalVisitors":     0,
			"conversionRate":    0,
			"totalOrders":       totalOrders,
			"totalRevenue":      totalRevenue,
			"averageOrderValue": avgOrderValue,
			"totalProductsSold": totalProductsSold,
		},
		"dailyData":   dailyData,
		"weeklyData":  weeklyData,
		"monthlyData": monthlyData,
		"topProducts": topMetrics,
	})
}

// ── Admin Panel Specific Controllers ────────────────────────────────────────

func GetAdminSellers(c *gin.Context) {
	var sellers []models.Seller
	query := config.DB.Model(&models.Seller{}).Order("created_at DESC")

	if search := c.Query("search"); search != "" {
		q := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(name) LIKE ? OR LOWER(store_name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(phone) LIKE ?", q, q, q, q)
	}

	if status := c.Query("status"); status != "" && status != "all" {
		query = query.Where("LOWER(status) = LOWER(?)", status)
	}

	if err := query.Find(&sellers).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data penjual"})
		return
	}

	type SellerWithStats struct {
		models.Seller
		TotalProducts int64 `json:"totalProducts"`
		TotalOrders   int64 `json:"totalOrders"`
	}

	var result []SellerWithStats
	for _, s := range sellers {
		hydrateSellerRealRating(&s)
		var prodCount int64
		config.DB.Model(&models.SellerProduct{}).Where("LOWER(seller_name) = LOWER(?) OR LOWER(store_name) = LOWER(?)", s.Name, s.StoreName).Count(&prodCount)

		var orderCount int64
		config.DB.Model(&models.SellerOrder{}).Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", s.ID, s.StoreName).Count(&orderCount)

		result = append(result, SellerWithStats{
			Seller:        s,
			TotalProducts: prodCount,
			TotalOrders:   orderCount,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"data": result,
	})
}

type UpdateAdminSellerStatusInput struct {
	Status           string `json:"status" binding:"required"`
	VerificationNote string `json:"verificationNote"`
}

func UpdateAdminSellerStatus(c *gin.Context) {
	id := c.Param("id")
	var seller models.Seller
	if err := config.DB.Where("id = ?", id).First(&seller).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Penjual tidak ditemukan"})
		return
	}

	var input UpdateAdminSellerStatusInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
		return
	}

	status := strings.TrimSpace(input.Status)
	allowedStatuses := map[string]bool{
		"Seller Terverifikasi": true,
		"Menunggu Verifikasi":  true,
		"Verifikasi Ditolak":   true,
		"Seller Aktif":         true,
		"Akun Ditangguhkan":    true,
	}
	if !allowedStatuses[status] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status seller tidak dikenali"})
		return
	}

	note := strings.TrimSpace(input.VerificationNote)
	switch status {
	case "Seller Terverifikasi":
		now := time.Now()
		seller.VerifiedAt = &now
		seller.VerificationNote = note
	case "Verifikasi Ditolak":
		seller.VerifiedAt = nil
		if note == "" {
			note = "Dokumen KTP atau NPWP belum sesuai/kurang jelas. Silakan unggah ulang."
		}
		seller.VerificationNote = note
	case "Menunggu Verifikasi":
		seller.VerifiedAt = nil
		seller.VerificationNote = note
	default:
		if note != "" {
			seller.VerificationNote = note
		}
	}

	seller.Status = status
	if err := config.DB.Save(&seller).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui status seller"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Status seller berhasil diperbarui",
		"data":    seller,
	})
}

func GetAdminSellerStats(c *gin.Context) {
	var totalSellers int64
	var totalProducts int64
	var totalOrders int64
	var totalRevenue float64

	config.DB.Model(&models.Seller{}).Count(&totalSellers)
	config.DB.Model(&models.SellerProduct{}).Count(&totalProducts)
	config.DB.Model(&models.SellerOrder{}).Count(&totalOrders)
	config.DB.Model(&models.SellerOrder{}).Where("status != ?", "Dibatalkan").Select("COALESCE(SUM(total_amount), 0)").Scan(&totalRevenue)

	c.JSON(http.StatusOK, gin.H{
		"totalSellers":  totalSellers,
		"totalProducts": totalProducts,
		"totalOrders":   totalOrders,
		"totalRevenue":  totalRevenue,
	})
}
