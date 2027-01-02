package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"
	"context"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/database"
	"github.com/Barrun-Kabir-Rifat/letseat/internal/handlers"
	"github.com/Barrun-Kabir-Rifat/letseat/internal/middleware"
	"github.com/Barrun-Kabir-Rifat/letseat/internal/repositories"
	"github.com/Barrun-Kabir-Rifat/letseat/internal/services"
	"github.com/labstack/echo/v4"
)

func main() {
	port := flag.Int("port", 8080, "Port number for the API server")
	flag.Parse()
	if *port < 1 || *port > 65535 {
		log.Fatal("Invalid port: must be between 1 and 65535")
	}

	db, err := database.Connect()
	if err != nil {
		log.Fatal("Database connection failed: ", err)
	}
	defer db.Close()

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET is not configured")
	}

	adminRepo := repositories.NewAdminRepository(db)
	adminHandler := handlers.NewAdminHandler(
		services.NewAdminService(adminRepo, jwtSecret))
	restaurantHandler := handlers.NewRestaurantHandler(
		services.NewRestaurantService(repositories.NewRestaurantRepository(db)))
	categoryHandler := handlers.NewCategoryHandler(
		services.NewCategoryService(repositories.NewCategoryRepository(db)))
	menuItemHandler := handlers.NewMenuItemHandler(
		services.NewMenuItemService(repositories.NewMenuItemRepository(db)))
	searchHandler := handlers.NewSearchHandler(
		services.NewSearchService(repositories.NewSearchRepository(db)))

	orderHandler := &handlers.OrderHandler{Repo: repositories.NewOrderRepository(db)}
		// cancel orders that ran out of time
	go func() {
		for range time.Tick(15 * time.Second) {
			if err := orderHandler.Repo.CancelExpired(context.Background()); err != nil {
				log.Print("cancel expired orders: ", err)
			}
		}
	}()
	
	profileHandler := &handlers.ProfileHandler{DB: db}
	owner := &handlers.OwnerHandler{DB: db}

	loggedIn := middleware.JWTAuth(jwtSecret, adminRepo)
	admin := []echo.MiddlewareFunc{loggedIn, middleware.RequireAdmin}
	ownRestaurant := []echo.MiddlewareFunc{loggedIn, owner.OwnsRestaurant()}
	ownItem := []echo.MiddlewareFunc{loggedIn, owner.OwnsMenuItem()}
	ownOrder := []echo.MiddlewareFunc{loggedIn, owner.OwnsOrder()}

	e := echo.New()
	api := e.Group("/api/v1")

	// accounts
	api.POST("/admin/login", adminHandler.Login)
	api.POST("/admin/logout", adminHandler.Logout, loggedIn)
	api.POST("/admin/register", adminHandler.Register, admin...)
	api.POST("/register", adminHandler.SignUp)
	api.POST("/verify-email", adminHandler.VerifyEmail)
	api.POST("/forgot-password", adminHandler.ForgotPassword)
	api.POST("/reset-password", adminHandler.ResetPassword)


	// profile
	api.GET("/me", profileHandler.Get, loggedIn)
	api.PUT("/me", profileHandler.Update, loggedIn)
	api.POST("/me/avatar", profileHandler.UploadAvatar, loggedIn)

	// restaurants
	api.GET("/restaurants", restaurantHandler.GetAll)
	api.GET("/restaurants/search", searchHandler.SearchRestaurants)
	api.GET("/restaurants/:id", restaurantHandler.GetByID)
	api.POST("/restaurants", restaurantHandler.Create, admin...)
	api.PUT("/restaurants/:id", restaurantHandler.Update, admin...)
	api.DELETE("/restaurants/:id", restaurantHandler.Delete, admin...)

	// categories
	api.GET("/categories", categoryHandler.GetAll)
	api.GET("/categories/:id", categoryHandler.GetByID)
	api.POST("/categories", categoryHandler.Create, admin...)
	api.PUT("/categories/:id", categoryHandler.Update, admin...)
	api.DELETE("/categories/:id", categoryHandler.Delete, admin...)

	// menu items
	api.GET("/restaurants/:id/menu-items", menuItemHandler.GetAllByRestaurantID)
	api.GET("/menu-items/search", searchHandler.SearchMenuItems)
	api.GET("/menu-items/:id", menuItemHandler.GetByID)
	api.POST("/restaurants/:id/menu-items", menuItemHandler.Create, ownRestaurant...)
	api.PUT("/menu-items/:id", menuItemHandler.Update, ownItem...)
	api.PATCH("/menu-items/:id/price", menuItemHandler.UpdatePrice, ownItem...)
	api.PATCH("/menu-items/:id/availability", menuItemHandler.UpdateAvailability, ownItem...)
	api.DELETE("/menu-items/:id", menuItemHandler.Delete, ownItem...)

	// owner's restaurants
	api.GET("/my/restaurants", owner.List, loggedIn)
	api.POST("/my/restaurants", owner.Save, loggedIn)
	api.PUT("/my/restaurants/:id", owner.Save, loggedIn)

	// orders
	api.POST("/orders", orderHandler.Create, loggedIn)
	api.GET("/orders/mine", orderHandler.Mine, loggedIn)
	api.GET("/orders", orderHandler.All, admin...)
	api.GET("/my/orders", orderHandler.ForOwner, loggedIn)
	api.PATCH("/orders/:id/status", orderHandler.UpdateStatus, ownOrder...)
	api.POST("/orders/:id/pay", orderHandler.Pay, loggedIn)
	api.POST("/orders/:id/cancel", orderHandler.CancelLate, loggedIn)
	api.GET("/reports/daily", orderHandler.DailyReport, admin...)
	api.GET("/my/reports/daily", orderHandler.OwnerDailyReport, loggedIn)
	api.GET("/reports/transactions", orderHandler.Transactions, admin...)
	api.GET("/my/reports/transactions", orderHandler.OwnerTransactions, loggedIn)
    



	api.GET("/my/riders", orderHandler.Riders, loggedIn)
	api.POST("/my/riders", orderHandler.AddRider, loggedIn)
	api.DELETE("/my/riders/:id", orderHandler.RemoveRider, loggedIn)
	api.GET("/my/assignments", orderHandler.Assignments, loggedIn)
	api.PATCH("/orders/:id/rider", orderHandler.Assign, loggedIn)
	api.GET("/rider/orders", orderHandler.RiderOrders, loggedIn)
	api.POST("/rider/orders/:id/pickup", orderHandler.PickUp, loggedIn)
	api.POST("/rider/orders/:id/deliver", orderHandler.Deliver, loggedIn)
		api.GET("/rider/history", orderHandler.History, loggedIn)


	notifications := &handlers.NotificationHandler{DB: db}
	api.GET("/notifications", notifications.List, loggedIn)
	api.POST("/notifications/read", notifications.MarkRead, loggedIn)


	api.GET("/locations", orderHandler.Locations)
	api.GET("/delivery-quote", orderHandler.Quote)
	api.PUT("/restaurants/:id/location", orderHandler.SetLocation, ownRestaurant...)

		api.GET("/charges", func(c echo.Context) error {
		return c.JSON(http.StatusOK, map[string]int{
			"delivery": repositories.DeliveryCharge,
			"percent":  repositories.ServicePercent,
			"platform": repositories.PlatformFee,
		})
	})

	images := &handlers.ImageHandler{DB: db}
	api.GET("/restaurants/:id/image", images.Get("restaurant_images"))
	api.GET("/menu-items/:id/image", images.Get("menu_item_images"))
	api.POST("/restaurants/:id/image", images.Upload("restaurant_images"), ownRestaurant...)
	api.POST("/menu-items/:id/image", images.Upload("menu_item_images"), ownItem...)
	
    api.GET("/promos", orderHandler.Promos)
	api.GET("/admin/promos", orderHandler.AllPromos, admin...)
	api.POST("/admin/promos", orderHandler.CreatePromo, admin...)
	api.PATCH("/admin/promos/:id", orderHandler.TogglePromo, admin...)

    
		support := &handlers.SupportHandler{DB: db}
	api.GET("/support", support.Mine, loggedIn)
	api.POST("/support", support.Send, loggedIn)
	api.GET("/admin/support", support.Waiting, admin...)
	api.GET("/admin/support/:id", support.Thread, admin...)
	api.POST("/admin/support/:id", support.Reply, admin...)
	api.POST("/support/resume", support.Resume, loggedIn)
	//api.POST("/support/resume", support.Resume, loggedIn)
    api.DELETE("/support", support.Clear, loggedIn)


	api.GET("/health", func(c echo.Context) error {
		return c.JSON(http.StatusOK, map[string]string{
			"status":  "success",
			"message": "LetsEat API is running.Great",
		})
	})

	log.Printf("LetsEat API starting on port %d", *port)
	if err := e.Start(fmt.Sprintf(":%d", *port)); err != nil && err != http.ErrServerClosed {
		log.Fatal("API server failed: ", err)
	}
}
