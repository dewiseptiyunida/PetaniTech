package controllers

import (
	"crypto/hmac"
	"crypto/sha512"
	"encoding/hex"
	"fmt"
	"io"
	"math"
	"net/http"
	"strings"
	"time"

	"backend-petani-tech/config"
	"backend-petani-tech/models"
	"backend-petani-tech/pkg/midtrans"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type MidtransChargeInput struct {
	OrderID     string  `json:"orderId" binding:"required"`
	PaymentType string  `json:"paymentType"` // qris, bank_transfer, gopay, echannel
	Bank        string  `json:"bank"`        // bca, bni, bri, permata, mandiri
	GrossAmount float64 `json:"grossAmount"`
}

// ChargeMidtrans initiates a real Midtrans Core API transaction
func ChargeMidtrans(c *gin.Context) {
	var input MidtransChargeInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Parameter tidak lengkap: " + err.Error()})
		return
	}

	var order models.SellerOrder
	if err := config.DB.Where("id = ? OR order_number = ?", input.OrderID, input.OrderID).First(&order).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	if order.PaymentStatus == "Lunas" || order.Status == "Dibatalkan" || order.Status == "Selesai" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pesanan ini tidak dapat diproses pembayarannya"})
		return
	}

	// Selalu gunakan total tagihan yang sudah divalidasi server agar tidak bisa dimanipulasi klien
	amount := math.Round(order.TotalAmount)
	if amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nominal tagihan pesanan tidak valid"})
		return
	}

	// Tentukan payment type
	paymentType := strings.ToLower(input.PaymentType)
	bank := strings.ToLower(input.Bank)

	// Jika paymentType kosong, deteksi dari PaymentMethod order
	if paymentType == "" {
		pm := strings.ToLower(order.PaymentMethod)
		if strings.Contains(pm, "qris") {
			paymentType = "qris"
		} else if strings.Contains(pm, "bca") || strings.Contains(pm, "transfer") || strings.Contains(pm, "bank") || strings.Contains(pm, "va") {
			paymentType = "bank_transfer"
			if strings.Contains(pm, "bni") {
				bank = "bni"
			} else if strings.Contains(pm, "bri") {
				bank = "bri"
			} else if strings.Contains(pm, "mandiri") {
				paymentType = "echannel"
			} else if strings.Contains(pm, "permata") {
				bank = "permata"
			} else {
				bank = "bca"
			}
		} else if strings.Contains(pm, "gopay") {
			paymentType = "gopay"
		} else {
			paymentType = "qris"
		}
	}

	payload := midtrans.ChargePayload{
		PaymentType: paymentType,
		TransactionDetails: midtrans.TransactionDetails{
			OrderID:     order.OrderNumber,
			GrossAmount: amount,
		},
		CustomerDetails: &midtrans.CustomerDetails{
			FirstName: order.BuyerName,
			Phone:     order.BuyerPhone,
			Address:   order.BuyerAddress,
		},
	}

	switch paymentType {
	case "qris":
		if order.PaymentQrUrl != "" || order.PaymentQrString != "" {
			c.JSON(http.StatusOK, gin.H{
				"message": "Transaksi pembayaran QRIS sudah tersedia",
				"data": gin.H{
					"orderNumber":       order.OrderNumber,
					"grossAmount":       fmt.Sprintf("%.0f", amount),
					"paymentType":       "qris",
					"transactionStatus": "pending",
					"qrUrl":             order.PaymentQrUrl,
					"proxyQrUrl":        "/payments/midtrans/qris-image/" + order.OrderNumber,
					"qrString":          order.PaymentQrString,
				},
			})
			return
		}
		payload.Qris = &midtrans.QrisParam{Acquirer: "gopay"}
	case "gopay":
		payload.PaymentType = "gopay"
	case "echannel":
		if order.PaymentBillKey != "" {
			c.JSON(http.StatusOK, gin.H{
				"message": "Transaksi pembayaran Mandiri Bill sudah tersedia",
				"data": gin.H{
					"orderNumber":       order.OrderNumber,
					"grossAmount":       fmt.Sprintf("%.0f", amount),
					"paymentType":       "echannel",
					"transactionStatus": "pending",
					"billKey":           order.PaymentBillKey,
					"billerCode":        order.PaymentBillerCode,
				},
			})
			return
		}
		payload.PaymentType = "echannel"
		payload.Echannel = &midtrans.EchannelParam{
			BillInfo1: "Pembayaran:",
			BillInfo2: "Pesanan PetaniTech",
		}
	case "bank_transfer":
		if bank == "" {
			bank = "bca"
		}
		if bank == "mandiri" {
			if order.PaymentBillKey != "" {
				c.JSON(http.StatusOK, gin.H{
					"message": "Transaksi pembayaran Mandiri Bill sudah tersedia",
					"data": gin.H{
						"orderNumber":       order.OrderNumber,
						"grossAmount":       fmt.Sprintf("%.0f", amount),
						"paymentType":       "echannel",
						"transactionStatus": "pending",
						"billKey":           order.PaymentBillKey,
						"billerCode":        order.PaymentBillerCode,
					},
				})
				return
			}
			payload.PaymentType = "echannel"
			payload.Echannel = &midtrans.EchannelParam{
				BillInfo1: "Pembayaran:",
				BillInfo2: "Pesanan PetaniTech",
			}
		} else {
			if order.PaymentVaNumber != "" {
				c.JSON(http.StatusOK, gin.H{
					"message": "Nomor Virtual Account sudah tersedia",
					"data": gin.H{
						"orderNumber":       order.OrderNumber,
						"grossAmount":       fmt.Sprintf("%.0f", amount),
						"paymentType":       "bank_transfer",
						"transactionStatus": "pending",
						"vaNumber":          order.PaymentVaNumber,
					},
				})
				return
			}
			payload.BankTransfer = &midtrans.BankTransferParam{Bank: bank}
		}
	}

	chargeResp, err := midtrans.Charge(payload)
	if err != nil {
		// Jika Midtrans melaporkan order_id sudah pernah dipakai (406), sinkronkan status dari Midtrans
		if chargeResp != nil && chargeResp.StatusCode == "406" {
			if statusResp, statusErr := midtrans.CheckStatus(order.OrderNumber); statusErr == nil {
				updates := map[string]interface{}{}
				var vaNum, billKey, billerCode string
				if len(statusResp.VaNumbers) > 0 {
					vaNum = statusResp.VaNumbers[0].VaNumber
					updates["payment_va_number"] = vaNum
				} else if statusResp.PermataVaNumber != "" {
					vaNum = statusResp.PermataVaNumber
					updates["payment_va_number"] = vaNum
				}
				if statusResp.BillKey != "" {
					billKey = statusResp.BillKey
					billerCode = statusResp.BillerCode
					updates["payment_bill_key"] = billKey
					updates["payment_biller_code"] = billerCode
				}
				if len(updates) > 0 {
					config.DB.Model(&order).Updates(updates)
				}
				_ = applyMidtransStatusUpdate(order.ID, strings.ToLower(statusResp.TransactionStatus), strings.ToLower(statusResp.FraudStatus), &order)
				c.JSON(http.StatusOK, gin.H{
					"message": "Transaksi pembayaran disinkronkan dari Midtrans",
					"data": gin.H{
						"orderNumber":       order.OrderNumber,
						"grossAmount":       statusResp.GrossAmount,
						"paymentType":       statusResp.PaymentType,
						"transactionStatus": statusResp.TransactionStatus,
						"transactionId":     statusResp.TransactionID,
						"qrUrl":             order.PaymentQrUrl,
						"proxyQrUrl":        "/payments/midtrans/qris-image/" + order.OrderNumber,
						"qrString":          order.PaymentQrString,
						"vaNumber":          firstNonEmpty(vaNum, order.PaymentVaNumber),
						"billKey":           firstNonEmpty(billKey, order.PaymentBillKey),
						"billerCode":        firstNonEmpty(billerCode, order.PaymentBillerCode),
					},
				})
				return
			}
		}
		c.JSON(http.StatusBadGateway, gin.H{
			"error":    err.Error(),
			"midtrans": chargeResp,
		})
		return
	}

	// Simpan detail pembayaran yang dihasilkan Midtrans ke database order
	updates := map[string]interface{}{
		"payment_status": "Menunggu Pembayaran",
	}

	// Ambil QR Code URL atau string jika QRIS
	if chargeResp.QrString != "" {
		updates["payment_qr_string"] = chargeResp.QrString
	}
	for _, act := range chargeResp.Actions {
		if act.Name == "generate-qr-code" {
			updates["payment_qr_url"] = act.URL
			break
		}
	}
	if updates["payment_qr_url"] == nil {
		for _, act := range chargeResp.Actions {
			if act.Name == "generate-qr-code-v2" {
				updates["payment_qr_url"] = act.URL
				break
			}
		}
	}

	// Ambil Virtual Account number jika Bank Transfer
	if len(chargeResp.VaNumbers) > 0 {
		updates["payment_va_number"] = chargeResp.VaNumbers[0].VaNumber
	} else if chargeResp.PermataVaNumber != "" {
		updates["payment_va_number"] = chargeResp.PermataVaNumber
	}

	// Mandiri Bill
	if chargeResp.BillKey != "" {
		updates["payment_bill_key"] = chargeResp.BillKey
		updates["payment_biller_code"] = chargeResp.BillerCode
	}

	config.DB.Model(&order).Updates(updates)

	c.JSON(http.StatusOK, gin.H{
		"message": "Transaksi pembayaran berhasil dibuat",
		"data": gin.H{
			"orderNumber":       order.OrderNumber,
			"grossAmount":       chargeResp.GrossAmount,
			"paymentType":       chargeResp.PaymentType,
			"transactionStatus": chargeResp.TransactionStatus,
			"transactionId":     chargeResp.TransactionID,
			"qrUrl":             updates["payment_qr_url"],
			"proxyQrUrl":        "/payments/midtrans/qris-image/" + order.OrderNumber,
			"qrString":          updates["payment_qr_string"],
			"vaNumber":          updates["payment_va_number"],
			"billKey":           updates["payment_bill_key"],
			"billerCode":        updates["payment_biller_code"],
			"actions":           chargeResp.Actions,
		},
	})
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}

// GetMidtransQrisImage proxies the Midtrans QRIS PNG image so web clients (Flutter Web/Chrome)
// can render the authentic Midtrans QRIS image without hitting browser CORS blocks.
func GetMidtransQrisImage(c *gin.Context) {
	orderID := c.Param("orderId")
	if orderID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Order ID diperlukan"})
		return
	}

	var order models.SellerOrder
	if err := config.DB.Where("id = ? OR order_number = ?", orderID, orderID).First(&order).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	qrURL := strings.TrimSpace(order.PaymentQrUrl)
	if qrURL == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "URL QRIS belum tersedia untuk pesanan ini"})
		return
	}

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Get(qrURL)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal mengambil gambar QRIS Midtrans: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Midtrans QRIS mengembalikan status error"})
		return
	}

	imgBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membaca gambar QRIS"})
		return
	}

	contentType := resp.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "image/png"
	}
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, contentType, imgBytes)
}

// CheckMidtransStatus handles Manual Cek Status / Sync API
func CheckMidtransStatus(c *gin.Context) {
	orderID := c.Param("orderId")
	if orderID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Order ID diperlukan"})
		return
	}

	var order models.SellerOrder
	if err := config.DB.Where("id = ? OR order_number = ?", orderID, orderID).Preload("Items").First(&order).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	statusResp, err := midtrans.CheckStatus(order.OrderNumber)
	if err != nil && order.ID != "" && order.ID != order.OrderNumber {
		if fallbackResp, fallbackErr := midtrans.CheckStatus(order.ID); fallbackErr == nil {
			statusResp = fallbackResp
			err = nil
		}
	}
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"message":       "Status lokal digunakan (Midtrans: " + err.Error() + ")",
			"orderStatus":   order.Status,
			"paymentStatus": order.PaymentStatus,
			"data":          order,
			"sync":          false,
		})
		return
	}

	// Sinkronkan juga info VA / Mandiri Bill jika sebelumnya kosong
	metaUpdates := map[string]interface{}{}
	if order.PaymentVaNumber == "" {
		if len(statusResp.VaNumbers) > 0 {
			metaUpdates["payment_va_number"] = statusResp.VaNumbers[0].VaNumber
		} else if statusResp.PermataVaNumber != "" {
			metaUpdates["payment_va_number"] = statusResp.PermataVaNumber
		}
	}
	if order.PaymentBillKey == "" && statusResp.BillKey != "" {
		metaUpdates["payment_bill_key"] = statusResp.BillKey
		metaUpdates["payment_biller_code"] = statusResp.BillerCode
	}
	if len(metaUpdates) > 0 {
		config.DB.Model(&order).Updates(metaUpdates)
	}

	// Update status pesanan berdasarkan respon Midtrans tanpa memundurkan status pengiriman/selesai
	txStatus := strings.ToLower(statusResp.TransactionStatus)
	fraudStatus := strings.ToLower(statusResp.FraudStatus)
	if err := applyMidtransStatusUpdate(order.ID, txStatus, fraudStatus, &order); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui status pesanan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":           "Sinkronisasi status berhasil",
		"sync":              true,
		"transactionStatus": txStatus,
		"orderStatus":       order.Status,
		"paymentStatus":     order.PaymentStatus,
		"data":              order,
		"midtrans":          statusResp,
	})
}

func verifyMidtransSignature(orderID, statusCode, grossAmount, signatureKey string) bool {
	serverKey := midtrans.GetConfig().ServerKey
	if serverKey == "" || orderID == "" || statusCode == "" || grossAmount == "" || signatureKey == "" {
		return false
	}
	raw := orderID + statusCode + grossAmount + serverKey
	sum := sha512.Sum512([]byte(raw))
	expectedHex := hex.EncodeToString(sum[:])
	return hmac.Equal([]byte(strings.ToLower(strings.TrimSpace(signatureKey))), []byte(expectedHex))
}

func applyMidtransStatusUpdate(orderLookupID, txStatus, fraudStatus string, outOrder *models.SellerOrder) error {
	return config.DB.Transaction(func(tx *gorm.DB) error {
		var order models.SellerOrder
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Preload("Items").
			Where("id = ? OR order_number = ?", orderLookupID, orderLookupID).
			First(&order).Error; err != nil {
			return err
		}

		prevStatus := order.Status
		newOrderStatus := order.Status
		newPaymentStatus := order.PaymentStatus

		switch txStatus {
		case "settlement":
			if order.Status != "Dikirim" && order.Status != "Selesai" && order.Status != "Dibatalkan" {
				newOrderStatus = "Diproses"
			}
			newPaymentStatus = "Lunas"
		case "capture":
			if fraudStatus == "challenge" {
				if order.Status != "Dikirim" && order.Status != "Selesai" && order.Status != "Dibatalkan" {
					newOrderStatus = "Menunggu Pembayaran"
				}
				newPaymentStatus = "Menunggu Konfirmasi"
			} else if fraudStatus == "" || fraudStatus == "accept" {
				if order.Status != "Dikirim" && order.Status != "Selesai" && order.Status != "Dibatalkan" {
					newOrderStatus = "Diproses"
				}
				newPaymentStatus = "Lunas"
			}
		case "pending":
			if order.Status != "Dikirim" && order.Status != "Selesai" && order.Status != "Dibatalkan" {
				newOrderStatus = "Menunggu Pembayaran"
			}
			if order.PaymentStatus != "Lunas" {
				newPaymentStatus = "Menunggu Pembayaran"
			}
		case "expire", "cancel", "deny":
			if order.Status != "Dikirim" && order.Status != "Selesai" {
				newOrderStatus = "Dibatalkan"
				newPaymentStatus = "Dibatalkan"
			}
		}

		if newOrderStatus != order.Status || newPaymentStatus != order.PaymentStatus {
			updates := map[string]interface{}{
				"status":         newOrderStatus,
				"payment_status": newPaymentStatus,
			}
			if newPaymentStatus == "Lunas" && order.PaidAt == nil {
				now := time.Now()
				updates["paid_at"] = &now
				order.PaidAt = &now
			}
			if err := tx.Model(&order).Updates(updates).Error; err != nil {
				return err
			}
			order.Status = newOrderStatus
			order.PaymentStatus = newPaymentStatus
			if newOrderStatus == "Dibatalkan" && prevStatus != "Dibatalkan" {
				if err := restoreOrderStockTx(tx, order.Items); err != nil {
					return err
				}
			}
		}

		if outOrder != nil {
			*outOrder = order
		}
		return nil
	})
}

// MidtransNotification handles webhook callbacks from Midtrans
func MidtransNotification(c *gin.Context) {
	var notif map[string]interface{}
	if err := c.ShouldBindJSON(&notif); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	orderID, _ := notif["order_id"].(string)
	txStatus, _ := notif["transaction_status"].(string)
	statusCode, _ := notif["status_code"].(string)
	grossAmount, _ := notif["gross_amount"].(string)
	signatureKey, _ := notif["signature_key"].(string)
	fraudStatus, _ := notif["fraud_status"].(string)

	if orderID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid order_id"})
		return
	}

	if !verifyMidtransSignature(orderID, statusCode, grossAmount, signatureKey) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid signature_key"})
		return
	}

	var order models.SellerOrder
	if err := applyMidtransStatusUpdate(orderID, strings.ToLower(txStatus), strings.ToLower(fraudStatus), &order); err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Order not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update order status"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}
