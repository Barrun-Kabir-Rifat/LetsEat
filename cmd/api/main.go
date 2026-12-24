package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"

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

	loggedIn := middleware.JWTAuth(jwtSecret, adminRepo)
	admin := []echo.MiddlewareFunc{loggedIn, middleware.RequireAdmin}


	owner := &handlers.OwnerHandler{DB: db}
	ownRestaurant := []echo.MiddlewareFunc{loggedIn, owner.OwnsRestaurant()}
	ownItem := []echo.MiddlewareFunc{loggedIn, owner.OwnsMenuItem()}




	e := echo.New()
	api := e.Group("/api/v1")

	api.POST("/admin/login", adminHandler.Login)
	api.POST("/admin/logout", adminHandler.Logout, loggedIn)
	api.POST("/admin/register", adminHandler.Register, admin...)
	api.POST("/register", adminHandler.SignUp)
	api.POST("/verify-email", adminHandler.VerifyEmail)
	api.POST("/forgot-password", adminHandler.ForgotPassword)
    api.POST("/reset-password", adminHandler.ResetPassword)
   
	api.GET("/restaurants", restaurantHandler.GetAll)
	api.GET("/restaurants/search", searchHandler.SearchRestaurants)
	api.GET("/restaurants/:id", restaurantHandler.GetByID)
	api.POST("/restaurants", restaurantHandler.Create, admin...)
	api.PUT("/restaurants/:id", restaurantHandler.Update, admin...)
	api.DELETE("/restaurants/:id", restaurantHandler.Delete, admin...)

	api.GET("/categories", categoryHandler.GetAll)
	api.GET("/categories/:id", categoryHandler.GetByID)
	api.POST("/categories", categoryHandler.Create, admin...)
	api.PUT("/categories/:id", categoryHandler.Update, admin...)
	api.DELETE("/categories/:id", categoryHandler.Delete, admin...)

	api.POST("/restaurants/:id/menu-items", menuItemHandler.Create, ownRestaurant...)
	api.PUT("/menu-items/:id", menuItemHandler.Update, ownItem...)
	api.PATCH("/menu-items/:id/price", menuItemHandler.UpdatePrice, ownItem...)
	api.PATCH("/menu-items/:id/availability", menuItemHandler.UpdateAvailability, ownItem...)
	api.DELETE("/menu-items/:id", menuItemHandler.Delete, ownItem...)

    api.GET("/my/restaurants", owner.List, loggedIn)
	api.POST("/my/restaurants", owner.Save, loggedIn)
	api.PUT("/my/restaurants/:id", owner.Save, loggedIn)

	orderHandler := &handlers.OrderHandler{Repo: repositories.NewOrderRepository(db)}
	api.POST("/orders", orderHandler.Create, loggedIn)
	api.GET("/orders/mine", orderHandler.Mine, loggedIn)
	api.GET("/orders", orderHandler.All, admin...)
	api.PATCH("/orders/:id/status", orderHandler.UpdateStatus, admin...)
	


	profileHandler := &handlers.ProfileHandler{DB: db}
	api.GET("/me", profileHandler.Get, loggedIn)
	api.PUT("/me", profileHandler.Update, loggedIn)
	api.POST("/me/avatar", profileHandler.UploadAvatar, loggedIn)

	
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