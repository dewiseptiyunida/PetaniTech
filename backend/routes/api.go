package routes

import (
	"backend-petani-tech/controllers"
	"backend-petani-tech/middleware"
	"github.com/gin-gonic/gin"
)

func RegisterRoutes(router *gin.Engine) {
	// Public Assets Routes (Diakses Flutter via ApiClient.getAsset)
	router.GET("/assets/*filepath", controllers.GetAsset)

	// Public Directus items compatibility alias di root level
	router.GET("/items/posts", controllers.GetPosts)
	router.GET("/items/posts/", controllers.GetPosts)
	router.GET("/items/posts/:id", controllers.GetPostByID)

	router.GET("/items/farms", controllers.GetFarms)
	router.GET("/items/farms/", controllers.GetFarms)
	router.GET("/items/farms/:id", controllers.GetFarmByID)
	router.POST("/items/farms", controllers.CreateFarm)
	router.POST("/items/farms/", controllers.CreateFarm)
	router.PUT("/items/farms/:id", controllers.UpdateFarm)
	router.DELETE("/items/farms/:id", controllers.DeleteFarm)

	v1 := router.Group("/api/v1")
	{
		auth := v1.Group("/auth")
		{
			auth.POST("/register", controllers.Register)
			auth.POST("/login", controllers.Login)
			auth.POST("/google", controllers.GoogleLogin)
			auth.POST("/password/request", controllers.RequestForgotPassword)
			auth.POST("/password/reset", controllers.ResetPassword)
			auth.POST("/password/change", middleware.AuthMiddleware(), controllers.ChangePassword)
			auth.POST("/admin/login", controllers.AdminLogin)
			auth.POST("/admin/login/", controllers.AdminLogin)

			// Seller Center Auth Routes
			auth.GET("/seller/me", controllers.GetSellerMe)
			auth.GET("/seller/me/", controllers.GetSellerMe)
			auth.POST("/seller/login", controllers.SellerLogin)
			auth.POST("/seller/login/", controllers.SellerLogin)
			auth.POST("/seller/register", controllers.SellerRegister)
			auth.POST("/seller/register/", controllers.SellerRegister)
			auth.PATCH("/seller/profile", controllers.UpdateSellerProfile)
			auth.PUT("/seller/profile", controllers.UpdateSellerProfile)
		}

		// Public Stats Endpoint (Real-time count dari database untuk Admin Panel)
		v1.GET("/stats", controllers.GetStats)
		v1.GET("/stats/", controllers.GetStats)

		// Live Weather Forecast Endpoint (Open-Meteo real-time meteorological forecast)
		v1.GET("/weather/forecast", controllers.GetWeatherForecast)
		v1.GET("/weather/forecast/", controllers.GetWeatherForecast)

		// Public Asset Route di bawah /api/v1
		v1.GET("/assets/*filepath", controllers.GetAsset)
		v1.POST("/upload", controllers.UploadFile)

		// Public Users Routes (Akses daftar pengguna untuk Admin Panel)
		v1.GET("/users", controllers.GetUsers)
		v1.GET("/users/", controllers.GetUsers)

		// Public Posts Routes (Bisa diakses mobile Flutter & Admin Panel)
		postsPublic := v1.Group("/posts")
		{
			postsPublic.GET("", controllers.GetPosts)
			postsPublic.GET("/", controllers.GetPosts)
			postsPublic.GET("/:id", controllers.GetPostByID)
			postsPublic.POST("", controllers.CreatePost)
			postsPublic.POST("/", controllers.CreatePost)
			postsPublic.PUT("/:id", controllers.UpdatePost)
			postsPublic.DELETE("/:id", controllers.DeletePost)
		}

		// Public Farms Routes (Bisa diakses mobile Flutter & Admin Panel)
		farmsPublic := v1.Group("/farms")
		{
			farmsPublic.GET("", controllers.GetFarms)
			farmsPublic.GET("/", controllers.GetFarms)
			farmsPublic.GET("/:id", controllers.GetFarmByID)
			farmsPublic.POST("", controllers.CreateFarm)
			farmsPublic.POST("/", controllers.CreateFarm)
			farmsPublic.PUT("/:id", controllers.UpdateFarm)
			farmsPublic.DELETE("/:id", controllers.DeleteFarm)
		}

		// Public Seller Products Routes (Untuk Petani-Tech Seller Center & Admin Panel)
		sellerProducts := v1.Group("/seller/products")
		{
			sellerProducts.GET("", controllers.GetSellerProducts)
			sellerProducts.GET("/", controllers.GetSellerProducts)
			sellerProducts.GET("/:id", controllers.GetSellerProductByID)
			sellerProducts.POST("", controllers.CreateSellerProduct)
			sellerProducts.POST("/", controllers.CreateSellerProduct)
			sellerProducts.PUT("/:id", controllers.UpdateSellerProduct)
			sellerProducts.DELETE("/:id", controllers.DeleteSellerProduct)
		}

		// Direct Alias /api/v1/products
		productsPublic := v1.Group("/products")
		{
			productsPublic.GET("", controllers.GetSellerProducts)
			productsPublic.GET("/", controllers.GetSellerProducts)
			productsPublic.GET("/:id", controllers.GetSellerProductByID)
			productsPublic.POST("", controllers.CreateSellerProduct)
			productsPublic.POST("/", controllers.CreateSellerProduct)
			productsPublic.PUT("/:id", controllers.UpdateSellerProduct)
			productsPublic.DELETE("/:id", controllers.DeleteSellerProduct)
		}

		// Seller Center Orders Routes
		sellerOrders := v1.Group("/seller/orders")
		{
			sellerOrders.GET("", controllers.GetSellerOrders)
			sellerOrders.GET("/", controllers.GetSellerOrders)
			sellerOrders.GET("/:id", controllers.GetSellerOrderByID)
			sellerOrders.POST("", controllers.CreateOrder)
			sellerOrders.POST("/", controllers.CreateOrder)
			sellerOrders.PUT("/:id", controllers.UpdateSellerOrderStatus)
			sellerOrders.PATCH("/:id", controllers.UpdateSellerOrderStatus)
			sellerOrders.PUT("/:id/status", controllers.UpdateSellerOrderStatus)
			sellerOrders.PUT("/:id/cancel", controllers.CancelOrder)
		}

		// Direct Alias /api/v1/orders (digunakan mobile Flutter & Client)
		ordersPublic := v1.Group("/orders")
		{
			ordersPublic.GET("", controllers.GetSellerOrders)
			ordersPublic.GET("/", controllers.GetSellerOrders)
			ordersPublic.GET("/:id", controllers.GetSellerOrderByID)
			ordersPublic.POST("", controllers.CreateOrder)
			ordersPublic.POST("/", controllers.CreateOrder)
			ordersPublic.PUT("/:id", controllers.UpdateSellerOrderStatus)
			ordersPublic.PATCH("/:id", controllers.UpdateSellerOrderStatus)
			ordersPublic.PUT("/:id/status", controllers.UpdateSellerOrderStatus)
			ordersPublic.PUT("/:id/cancel", controllers.CancelOrder)
		}

		// Payment Routes (Midtrans Core API & Sync)
		payments := v1.Group("/payments/midtrans")
		{
			payments.POST("/charge", controllers.ChargeMidtrans)
			payments.GET("/status/:orderId", controllers.CheckMidtransStatus)
			payments.GET("/qris-image/:orderId", controllers.GetMidtransQrisImage)
			payments.POST("/notification", controllers.MidtransNotification)
		}

		// Shipping Routes (RajaOngkir V2 Integration)
		shipping := v1.Group("/shipping")
		{
			shipping.GET("/provinces", controllers.GetProvinces)
			shipping.GET("/cities", controllers.GetCities)
			shipping.POST("/cost", controllers.CalculateShippingCost)
		}

		// Product Reviews & Ratings Routes
		reviews := v1.Group("/reviews")
		{
			reviews.GET("", controllers.GetProductReviews)
			reviews.GET("/", controllers.GetProductReviews)
			reviews.POST("", controllers.CreateProductReview)
			reviews.POST("/", controllers.CreateProductReview)
		}

		// User Notifications Routes (Orders, Chat, Insect Trap, Disease Scan)
		notifications := v1.Group("/notifications")
		{
			notifications.GET("", controllers.GetNotifications)
			notifications.GET("/", controllers.GetNotifications)
			notifications.PUT("/read-all", controllers.MarkAllNotificationsRead)
			notifications.PATCH("/read-all", controllers.MarkAllNotificationsRead)
			notifications.PUT("/:id/read", controllers.MarkNotificationRead)
			notifications.PATCH("/:id/read", controllers.MarkNotificationRead)
		}

		// IoT Insect Smart Trap Routes (ESP32, Sensor LDR, Blower, & Decision Tree AI)
		insects := v1.Group("/insects")
		{
			insects.POST("/detect", controllers.DetectInsect)
			insects.GET("/dashboard", middleware.AuthMiddleware(), controllers.GetInsectDashboard)
			insects.GET("/history", middleware.AuthMiddleware(), controllers.GetInsectHistory)
			insects.DELETE("/reset", middleware.AuthMiddleware(), middleware.AdminOnly(), controllers.ResetInsectData)
		}

		// IoT Device Pairing Routes (Per-Account Device Claiming)
		devices := v1.Group("/devices", middleware.AuthMiddleware())
		{
			devices.GET("/my", controllers.GetMyIoTDevices)
			devices.POST("/claim", controllers.ClaimIoTDevice)
			devices.DELETE("/:deviceId", controllers.UnclaimIoTDevice)
		}

		// Seller Center Finance Routes
		sellerFinance := v1.Group("/seller/finance")
		{
			sellerFinance.GET("/summary", controllers.GetSellerFinanceSummary)
			sellerFinance.GET("/transactions", controllers.GetSellerTransactions)
			sellerFinance.POST("/withdraw", controllers.WithdrawSellerBalance)
		}

		// Seller Center Analytics Routes
		v1.GET("/seller/analytics", controllers.GetSellerAnalytics)

		// Seller Center Notifications Routes
		sellerNotifications := v1.Group("/seller/notifications")
		{
			sellerNotifications.GET("", controllers.GetSellerNotifications)
			sellerNotifications.GET("/", controllers.GetSellerNotifications)
			sellerNotifications.PUT("/read-all", controllers.MarkAllSellerNotificationsRead)
			sellerNotifications.PATCH("/read-all", controllers.MarkAllSellerNotificationsRead)
			sellerNotifications.PUT("/:id/read", controllers.MarkSellerNotificationRead)
			sellerNotifications.PATCH("/:id/read", controllers.MarkSellerNotificationRead)
		}

		// Promotions & Vouchers Routes (Seller Center & Mobile Buyer Integration)
		promotions := v1.Group("/promotions")
		{
			promotions.GET("", controllers.GetPromotions)
			promotions.GET("/", controllers.GetPromotions)
			promotions.POST("", controllers.CreatePromotion)
			promotions.POST("/", controllers.CreatePromotion)
			promotions.PUT("/:id", controllers.UpdatePromotion)
			promotions.PATCH("/:id", controllers.UpdatePromotion)
			promotions.DELETE("/:id", controllers.DeletePromotion)
			promotions.POST("/validate", controllers.ValidatePromotion)
		}

		sellerPromotions := v1.Group("/seller/promotions")
		{
			sellerPromotions.GET("", controllers.GetPromotions)
			sellerPromotions.GET("/", controllers.GetPromotions)
			sellerPromotions.POST("", controllers.CreatePromotion)
			sellerPromotions.POST("/", controllers.CreatePromotion)
			sellerPromotions.PUT("/:id", controllers.UpdatePromotion)
			sellerPromotions.PATCH("/:id", controllers.UpdatePromotion)
			sellerPromotions.DELETE("/:id", controllers.DeletePromotion)
		}

		// Chat Routes (Sinkronisasi percakapan pembeli & penjual)
		chats := v1.Group("/chats")
		{
			chats.GET("", controllers.GetChatRooms)
			chats.GET("/", controllers.GetChatRooms)
			chats.GET("/:id", controllers.GetChatRoomByID)
			chats.GET("/:id/messages", controllers.GetChatMessages)
			chats.POST("/messages", controllers.SendMessage)
			chats.PUT("/:id/read", controllers.MarkChatAsRead)
			chats.PATCH("/:id/read", controllers.MarkChatAsRead)
		}

		// Cart Routes (Sinkronisasi keranjang belanja pembeli di PostgreSQL)
		cart := v1.Group("/cart")
		{
			cart.GET("", controllers.GetCart)
			cart.GET("/", controllers.GetCart)
			cart.PUT("", controllers.SyncCart)
			cart.PUT("/", controllers.SyncCart)
			cart.DELETE("", controllers.ClearCart)
			cart.DELETE("/", controllers.ClearCart)
		}

		// User Address Routes (Sinkronisasi multi-alamat antara Profil & Checkout)
		addresses := v1.Group("/addresses")
		{
			addresses.GET("", controllers.GetAddresses)
			addresses.GET("/", controllers.GetAddresses)
			addresses.POST("", controllers.CreateAddress)
			addresses.POST("/", controllers.CreateAddress)
			addresses.PUT("/:id", controllers.UpdateAddress)
			addresses.DELETE("/:id", controllers.DeleteAddress)
		}

		// Seller Center Chat Alias
		sellerChats := v1.Group("/seller/chats")
		{
			sellerChats.GET("", controllers.GetChatRooms)
			sellerChats.GET("/", controllers.GetChatRooms)
			sellerChats.GET("/:id", controllers.GetChatRoomByID)
			sellerChats.GET("/:id/messages", controllers.GetChatMessages)
			sellerChats.POST("/messages", controllers.SendMessage)
			sellerChats.PUT("/:id/read", controllers.MarkChatAsRead)
			sellerChats.PATCH("/:id/read", controllers.MarkChatAsRead)
		}

		// Admin Panel Management for Seller Center (Protected: Administrator Only)
		adminGroup := v1.Group("/admin")
		adminGroup.Use(middleware.AuthMiddleware(), middleware.AdminOnly())
		{
			adminGroup.GET("/me", controllers.GetAdminMe)
			adminGroup.GET("/me/", controllers.GetAdminMe)
			adminGroup.PUT("/users/:id/role", controllers.UpdateUserRole)
			adminGroup.PUT("/users/:id/status", controllers.UpdateUserStatus)
			adminGroup.DELETE("/users/:id", controllers.DeleteUser)
			adminGroup.DELETE("/reviews/:id", controllers.DeleteProductReview)
			adminGroup.GET("/sellers", controllers.GetAdminSellers)
			adminGroup.GET("/sellers/", controllers.GetAdminSellers)
			adminGroup.PUT("/sellers/:id/status", controllers.UpdateAdminSellerStatus)
			adminGroup.GET("/seller-orders", controllers.GetSellerOrders)
			adminGroup.PUT("/seller-orders/:id/status", controllers.UpdateSellerOrderStatus)
			adminGroup.GET("/seller-stats", controllers.GetAdminSellerStats)
			adminGroup.POST("/commodities", controllers.CreateCommodity)
			adminGroup.PUT("/commodities/:id", controllers.UpdateCommodity)
			adminGroup.DELETE("/commodities/:id", controllers.DeleteCommodity)
		}
		// Direct Alias untuk kemudahan akses
		v1.GET("/seller/stores", controllers.GetAdminSellers)

		// Public alias untuk Flutter ($appUrl/items/posts, commodities, communities, farms)
		itemsPublic := v1.Group("/items")
		{
			itemsPublic.GET("/posts", controllers.GetPosts)
			itemsPublic.GET("/posts/", controllers.GetPosts)
			itemsPublic.GET("/posts/:id", controllers.GetPostByID)

			itemsPublic.GET("/farms", controllers.GetFarms)
			itemsPublic.GET("/farms/", controllers.GetFarms)
			itemsPublic.GET("/farms/:id", controllers.GetFarmByID)
			itemsPublic.POST("/farms", controllers.CreateFarm)
			itemsPublic.POST("/farms/", controllers.CreateFarm)
			itemsPublic.PUT("/farms/:id", controllers.UpdateFarm)
			itemsPublic.DELETE("/farms/:id", controllers.DeleteFarm)

			itemsPublic.GET("/communities", controllers.GetCommunities)
			itemsPublic.GET("/communities/", controllers.GetCommunities)
			itemsPublic.GET("/communities/:id", controllers.GetCommunityByID)

			itemsPublic.GET("/commodities", controllers.GetCommodities)
			itemsPublic.GET("/commodities/", controllers.GetCommodities)
		}

		// Public Communities Routes
		communitiesPublic := v1.Group("/communities")
		{
			communitiesPublic.GET("", controllers.GetCommunities)
			communitiesPublic.GET("/", controllers.GetCommunities)
			communitiesPublic.GET("/:id", controllers.GetCommunityByID)
		}

		// Protected Routes (Memerlukan token login Admin/User)
		protected := v1.Group("/")
		protected.Use(middleware.AuthMiddleware())
		{
			users := protected.Group("/users")
			{
				users.GET("/profile", controllers.GetProfile)
				users.GET("/me", controllers.GetProfile)
				users.PUT("/profile", controllers.UpdateProfile)
				users.PUT("/me", controllers.UpdateProfile)
				users.PATCH("/profile", controllers.UpdateProfile)
				users.PATCH("/me", controllers.UpdateProfile)
				users.POST("/avatar", controllers.UploadAvatar)
				users.POST("/upload", controllers.UploadAvatar)
			}

			communitiesProtected := protected.Group("/communities")
			{
				communitiesProtected.POST("", controllers.CreateCommunity)
				communitiesProtected.POST("/", controllers.CreateCommunity)
				communitiesProtected.PUT("/:id", controllers.UpdateCommunity)
				communitiesProtected.DELETE("/:id", controllers.DeleteCommunity)
			}

			predictions := protected.Group("/predictions")
			{
				predictions.POST("", controllers.CreatePrediction)
				predictions.POST("/", controllers.CreatePrediction)
				predictions.GET("", controllers.GetPredictions)
				predictions.GET("/", controllers.GetPredictions)
				predictions.GET("/:id", controllers.GetPredictionByID)
				predictions.PUT("/:id", controllers.UpdatePrediction)
				predictions.DELETE("/:id", controllers.DeletePrediction)
			}
		}
	}
}
