package controllers

import (
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm/clause"
)

type AppNotification struct {
	ID        string                 `json:"id"`
	Type      string                 `json:"type"` // "order" | "chat" | "insect" | "disease" | "info"
	Title     string                 `json:"title"`
	Message   string                 `json:"message"`
	IsRead    bool                   `json:"isRead"`
	CreatedAt time.Time              `json:"createdAt"`
	RefID     string                 `json:"refId,omitempty"`
	Extra     map[string]interface{} `json:"extra,omitempty"`
}

func resolveNotificationUserID(c *gin.Context) string {
	if uid, exists := c.Get("user_id"); exists {
		if s, ok := uid.(string); ok && strings.TrimSpace(s) != "" {
			return strings.TrimSpace(s)
		}
	}
	if q := strings.TrimSpace(c.Query("user_id")); q != "" {
		return q
	}
	return "default-buyer"
}

func formatRupiahSimple(v float64) string {
	n := int64(v + 0.5)
	s := fmt.Sprintf("%d", n)
	if len(s) <= 3 {
		return "Rp " + s
	}
	var out []string
	for len(s) > 3 {
		out = append([]string{s[len(s)-3:]}, out...)
		s = s[:len(s)-3]
	}
	out = append([]string{s}, out...)
	return "Rp " + strings.Join(out, ".")
}

func GetNotifications(c *gin.Context) {
	userID := resolveNotificationUserID(c)

	var reads []models.NotificationRead
	config.DB.Where("user_id = ?", userID).Find(&reads)
	readMap := make(map[string]bool, len(reads))
	for _, r := range reads {
		readMap[r.NotificationID] = true
	}

	notifications := make([]AppNotification, 0)

	// 1. Notifikasi Pesanan & Pembayaran Midtrans (dari seller_orders)
	var orders []models.SellerOrder
	config.DB.Order("date_created DESC").Limit(20).Find(&orders)
	for _, ord := range orders {
		notifID := fmt.Sprintf("order:%s:%s:%s", ord.ID, ord.Status, ord.PaymentStatus)
		title := fmt.Sprintf("Update Pesanan #%s", ord.OrderNumber)
		msg := fmt.Sprintf("Status pesanan: %s", ord.Status)

		switch ord.Status {
		case "Menunggu Pembayaran":
			title = fmt.Sprintf("Menunggu Pembayaran #%s", ord.OrderNumber)
			msg = fmt.Sprintf("Selesaikan pembayaran %s via %s agar pesanan segera diproses.", formatRupiahSimple(ord.TotalAmount), ord.PaymentMethod)
		case "Diproses":
			if strings.EqualFold(ord.PaymentStatus, "Lunas") {
				title = fmt.Sprintf("Pembayaran Lunas #%s", ord.OrderNumber)
				msg = fmt.Sprintf("Pembayaran %s terkonfirmasi. %s sedang menyiapkan pesanan Anda.", formatRupiahSimple(ord.TotalAmount), ord.StoreName)
			} else {
				title = fmt.Sprintf("Pesanan Diproses #%s", ord.OrderNumber)
				msg = fmt.Sprintf("%s sedang menyiapkan pesanan Anda (%s).", ord.StoreName, formatRupiahSimple(ord.TotalAmount))
			}
		case "Dikirim":
			title = fmt.Sprintf("Pesanan Dikirim #%s", ord.OrderNumber)
			if ord.TrackingNumber != "" {
				msg = fmt.Sprintf("Pesanan dikirim via %s • Resi: %s", ord.Courier, ord.TrackingNumber)
			} else {
				msg = fmt.Sprintf("Pesanan sedang dalam perjalanan bersama %s.", ord.Courier)
			}
		case "Selesai":
			title = fmt.Sprintf("Pesanan Selesai #%s", ord.OrderNumber)
			if ord.Reviewed {
				msg = "Pesanan selesai dan ulasan Anda telah tersimpan."
			} else {
				msg = "Pesanan telah selesai! Yuk beri rating & ulasan untuk produk yang Anda beli."
			}
		case "Dibatalkan":
			title = fmt.Sprintf("Pesanan Dibatalkan #%s", ord.OrderNumber)
			if strings.TrimSpace(ord.Note) != "" {
				msg = fmt.Sprintf("Alasan: %s", ord.Note)
			} else {
				msg = "Pesanan dibatalkan dan stok produk telah dikembalikan."
			}
		}

		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "order",
			Title:     title,
			Message:   msg,
			IsRead:    readMap[notifID],
			CreatedAt: ord.DateCreated,
			RefID:     ord.ID,
			Extra: map[string]interface{}{
				"orderId":       ord.ID,
				"orderNumber":   ord.OrderNumber,
				"status":        ord.Status,
				"paymentStatus": ord.PaymentStatus,
			},
		})
	}

	// 2. Notifikasi Chat Penjual (dari chat_rooms)
	var rooms []models.ChatRoom
	config.DB.Order("last_message_at DESC").Limit(10).Find(&rooms)
	for _, rm := range rooms {
		if rm.LastMessage == "" {
			continue
		}
		if rm.BuyerUnread <= 0 && rm.StoreName == "" {
			continue
		}
		notifID := fmt.Sprintf("chat:%s:%d", rm.ID, rm.LastMessageAt.Unix())
		title := fmt.Sprintf("Pesan dari %s", rm.StoreName)
		if rm.BuyerUnread > 0 {
			title = fmt.Sprintf("%d Pesan Baru dari %s", rm.BuyerUnread, rm.StoreName)
		}
		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "chat",
			Title:     title,
			Message:   rm.LastMessage,
			IsRead:    readMap[notifID] || rm.BuyerUnread == 0,
			CreatedAt: rm.LastMessageAt,
			RefID:     rm.ID,
			Extra: map[string]interface{}{
				"roomId":      rm.ID,
				"storeName":   rm.StoreName,
				"storeAvatar": rm.StoreAvatar,
				"buyerUnread": rm.BuyerUnread,
			},
		})
	}

	// 3. Notifikasi Smart Trap Hama (dari insect_detections)
	var validInsectCount int64
	config.DB.Model(&models.InsectDetection{}).Where("ai_prediction_class = ?", 1).Count(&validInsectCount)
	var latestInsect models.InsectDetection
	if err := config.DB.Order("detected_at DESC").First(&latestInsect).Error; err == nil {
		assessment := AssessFarmDanger(validInsectCount)
		notifID := fmt.Sprintf("insect:%s:%d", assessment.Level, validInsectCount)
		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "insect",
			Title:     fmt.Sprintf("Smart Trap Hama: %s (%d ekor)", assessment.Level, validInsectCount),
			Message:   assessment.Recommendation,
			IsRead:    readMap[notifID],
			CreatedAt: latestInsect.DetectedAt,
			RefID:     latestInsect.DeviceID,
			Extra: map[string]interface{}{
				"level":      assessment.Level,
				"validCount": validInsectCount,
				"deviceId":   latestInsect.DeviceID,
			},
		})
	}

	// 4. Notifikasi Prediksi Penyakit Tanaman (dari disease_predictions)
	var latestDisease models.DiseasePrediction
	if err := config.DB.Order("created_at DESC").First(&latestDisease).Error; err == nil && strings.TrimSpace(latestDisease.PredictionResult) != "" {
		notifID := fmt.Sprintf("disease:%s", latestDisease.ID)
		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "disease",
			Title:     fmt.Sprintf("Deteksi Penyakit: %s", latestDisease.PredictionResult),
			Message:   "Hasil pemindaian penyakit tanaman terbaru telah tersimpan di riwayat Anda.",
			IsRead:    readMap[notifID],
			CreatedAt: latestDisease.CreatedAt,
			RefID:     latestDisease.ID,
			Extra: map[string]interface{}{
				"predictionResult": latestDisease.PredictionResult,
				"imageUrl":         latestDisease.ImageURL,
			},
		})
	}

	// Urutkan terbaru terlebih dahulu
	sort.Slice(notifications, func(i, j int) bool {
		return notifications[i].CreatedAt.After(notifications[j].CreatedAt)
	})

	unreadCount := 0
	for _, n := range notifications {
		if !n.IsRead {
			unreadCount++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data":        notifications,
		"unreadCount": unreadCount,
		"total":       len(notifications),
	})
}

func MarkNotificationRead(c *gin.Context) {
	userID := resolveNotificationUserID(c)
	notifID := strings.TrimSpace(c.Param("id"))
	if notifID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "ID notifikasi diperlukan"})
		return
	}

	record := models.NotificationRead{
		UserID:         userID,
		NotificationID: notifID,
		ReadAt:         time.Now(),
	}
	config.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&record)

	c.JSON(http.StatusOK, gin.H{
		"message":        "Notifikasi ditandai sudah dibaca",
		"notificationId": notifID,
	})
}

func MarkAllNotificationsRead(c *gin.Context) {
	userID := resolveNotificationUserID(c)
	var body struct {
		IDs []string `json:"ids"`
	}
	_ = c.ShouldBindJSON(&body)

	now := time.Now()
	for _, id := range body.IDs {
		clean := strings.TrimSpace(id)
		if clean == "" {
			continue
		}
		record := models.NotificationRead{
			UserID:         userID,
			NotificationID: clean,
			ReadAt:         now,
		}
		config.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&record)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Semua notifikasi ditandai sudah dibaca",
	})
}

func GetSellerNotifications(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}
	sellerKey := "seller:" + seller.ID

	var reads []models.NotificationRead
	config.DB.Where("user_id = ?", sellerKey).Find(&reads)
	readMap := make(map[string]bool, len(reads))
	for _, r := range reads {
		readMap[r.NotificationID] = true
	}

	notifications := make([]AppNotification, 0)

	// 1. Notifikasi Pesanan Masuk & Pembayaran Pembeli
	var orders []models.SellerOrder
	config.DB.Where("seller_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName).
		Order("date_created DESC").Limit(25).Find(&orders)
	for _, ord := range orders {
		notifID := fmt.Sprintf("seller:order:%s:%s:%s", ord.ID, ord.Status, ord.PaymentStatus)
		title := fmt.Sprintf("Pesanan #%s • %s", ord.OrderNumber, ord.Status)
		msg := fmt.Sprintf("Pembeli %s (%s)", ord.BuyerName, formatRupiahSimple(ord.TotalAmount))

		switch ord.Status {
		case "Menunggu Pembayaran":
			title = fmt.Sprintf("Pesanan Baru #%s", ord.OrderNumber)
			msg = fmt.Sprintf("%s membuat pesanan %s via %s (Menunggu Pembayaran).", ord.BuyerName, formatRupiahSimple(ord.TotalAmount), ord.PaymentMethod)
		case "Diproses":
			if strings.EqualFold(ord.PaymentStatus, "Lunas") {
				title = fmt.Sprintf("Pembayaran Lunas #%s", ord.OrderNumber)
				msg = fmt.Sprintf("Pembayaran %s dari %s telah lunas. Segera kemas & kirim pesanan.", formatRupiahSimple(ord.TotalAmount), ord.BuyerName)
			} else {
				title = fmt.Sprintf("Perlu Dikirim #%s", ord.OrderNumber)
				msg = fmt.Sprintf("Pesanan dari %s (%s) siap diproses dan dikirim.", ord.BuyerName, formatRupiahSimple(ord.TotalAmount))
			}
		case "Dikirim":
			title = fmt.Sprintf("Pesanan Dikirim #%s", ord.OrderNumber)
			msg = fmt.Sprintf("Pesanan ke %s sedang dalam pengiriman (%s).", ord.BuyerName, ord.Courier)
		case "Selesai":
			title = fmt.Sprintf("Pesanan Selesai #%s", ord.OrderNumber)
			msg = fmt.Sprintf("Pesanan %s dari %s telah selesai (%s).", ord.OrderNumber, ord.BuyerName, formatRupiahSimple(ord.TotalAmount))
		case "Dibatalkan":
			title = fmt.Sprintf("Pesanan Dibatalkan #%s", ord.OrderNumber)
			msg = fmt.Sprintf("Pesanan dari %s dibatalkan.", ord.BuyerName)
		}

		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "order",
			Title:     title,
			Message:   msg,
			IsRead:    readMap[notifID],
			CreatedAt: ord.DateCreated,
			RefID:     ord.ID,
			Extra: map[string]interface{}{
				"screen":        "Orders",
				"orderId":       ord.ID,
				"orderNumber":   ord.OrderNumber,
				"status":        ord.Status,
				"paymentStatus": ord.PaymentStatus,
			},
		})
	}

	// 2. Notifikasi Chat Masuk dari Pembeli
	var rooms []models.ChatRoom
	chatQuery := config.DB.Order("last_message_at DESC").Limit(15)
	if seller != nil {
		chatQuery = chatQuery.Where("store_id = ? OR LOWER(store_name) = LOWER(?)", seller.ID, seller.StoreName)
	}
	chatQuery.Find(&rooms)
	for _, rm := range rooms {
		if strings.TrimSpace(rm.LastMessage) == "" {
			continue
		}
		if rm.SellerUnread <= 0 && strings.TrimSpace(rm.BuyerName) == "" {
			continue
		}
		notifID := fmt.Sprintf("seller:chat:%s:%d", rm.ID, rm.LastMessageAt.Unix())
		title := fmt.Sprintf("Pesan dari %s", rm.BuyerName)
		if rm.SellerUnread > 0 {
			title = fmt.Sprintf("%d Pesan Baru dari %s", rm.SellerUnread, rm.BuyerName)
		}
		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "chat",
			Title:     title,
			Message:   rm.LastMessage,
			IsRead:    readMap[notifID] || rm.SellerUnread == 0,
			CreatedAt: rm.LastMessageAt,
			RefID:     rm.ID,
			Extra: map[string]interface{}{
				"screen":       "ChatRoom",
				"roomId":       rm.ID,
				"buyerName":    rm.BuyerName,
				"sellerUnread": rm.SellerUnread,
			},
		})
	}

	// 3. Notifikasi Peringatan Stok Menipis / Habis
	var lowProducts []models.SellerProduct
	prodQuery := config.DB.Where("stock = 0 OR stock <= min_stock_alert").Order("stock ASC, date_updated DESC").Limit(15)
	if seller != nil {
		prodQuery = prodQuery.Where("LOWER(store_name) = LOWER(?) OR LOWER(seller_name) = LOWER(?)", seller.StoreName, seller.Name)
	}
	prodQuery.Find(&lowProducts)
	for _, p := range lowProducts {
		notifID := fmt.Sprintf("seller:stock:%s:%d", p.ID, p.Stock)
		title := fmt.Sprintf("Stok Menipis: %s", p.Name)
		msg := fmt.Sprintf("Sisa stok tinggal %d %s (batas minimum %d). Segera lakukan restock.", p.Stock, p.Unit, p.MinStockAlert)
		if p.Stock == 0 {
			title = fmt.Sprintf("Stok Habis: %s", p.Name)
			msg = fmt.Sprintf("Produk %s sedang habis (0 %s). Pembeli tidak dapat memesan produk ini.", p.Name, p.Unit)
		}
		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "stock",
			Title:     title,
			Message:   msg,
			IsRead:    readMap[notifID],
			CreatedAt: p.DateUpdated,
			RefID:     p.ID,
			Extra: map[string]interface{}{
				"screen":    "Inventory",
				"productId": p.ID,
				"stock":     p.Stock,
			},
		})
	}

	// 4. Notifikasi Ulasan Pembeli Baru
	var reviews []models.ProductReview
	if len(orders) > 0 {
		orderIDs := make([]string, 0, len(orders))
		for _, o := range orders {
			orderIDs = append(orderIDs, o.ID)
		}
		config.DB.Where("order_id IN ?", orderIDs).Order("created_at DESC").Limit(15).Find(&reviews)
	}
	for _, rev := range reviews {
		notifID := fmt.Sprintf("seller:review:%s", rev.ID)
		title := fmt.Sprintf("Ulasan %d★ untuk %s", rev.Rating, rev.ProductName)
		msg := fmt.Sprintf("%s: \"%s\"", rev.UserName, rev.Comment)
		notifications = append(notifications, AppNotification{
			ID:        notifID,
			Type:      "review",
			Title:     title,
			Message:   msg,
			IsRead:    readMap[notifID],
			CreatedAt: rev.CreatedAt,
			RefID:     rev.ID,
			Extra: map[string]interface{}{
				"screen":      "Reviews",
				"productName": rev.ProductName,
				"rating":      rev.Rating,
			},
		})
	}

	sort.Slice(notifications, func(i, j int) bool {
		return notifications[i].CreatedAt.After(notifications[j].CreatedAt)
	})

	unreadCount := 0
	for _, n := range notifications {
		if !n.IsRead {
			unreadCount++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data":        notifications,
		"unreadCount": unreadCount,
		"total":       len(notifications),
	})
}

func MarkSellerNotificationRead(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}
	sellerKey := "seller:" + seller.ID
	notifID := strings.TrimSpace(c.Param("id"))
	if notifID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "ID notifikasi diperlukan"})
		return
	}

	record := models.NotificationRead{
		UserID:         sellerKey,
		NotificationID: notifID,
		ReadAt:         time.Now(),
	}
	config.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&record)

	c.JSON(http.StatusOK, gin.H{
		"message":        "Notifikasi ditandai sudah dibaca",
		"notificationId": notifID,
	})
}

func MarkAllSellerNotificationsRead(c *gin.Context) {
	seller, err := requireAuthenticatedSeller(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"message": "Token seller diperlukan atau tidak valid"})
		return
	}
	sellerKey := "seller:" + seller.ID
	var body struct {
		IDs []string `json:"ids"`
	}
	_ = c.ShouldBindJSON(&body)

	now := time.Now()
	for _, id := range body.IDs {
		clean := strings.TrimSpace(id)
		if clean == "" {
			continue
		}
		record := models.NotificationRead{
			UserID:         sellerKey,
			NotificationID: clean,
			ReadAt:         now,
		}
		config.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&record)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Semua notifikasi seller ditandai sudah dibaca",
	})
}
