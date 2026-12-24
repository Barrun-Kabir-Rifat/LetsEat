package handlers

import (
	"errors"
	"log"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/models"
	"github.com/Barrun-Kabir-Rifat/letseat/internal/repositories"
	"github.com/labstack/echo/v4"
)

type OrderHandler struct {
	Repo *repositories.OrderRepository
}

func (h *OrderHandler) Create(c echo.Context) error {
	var req struct {
		RestaurantID int64              `json:"restaurant_id"`
		Phone        string             `json:"phone"`
		Address      string             `json:"address"`
		Items        []models.OrderItem `json:"items"`
	}
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}

	req.Phone = strings.TrimSpace(req.Phone)
	req.Address = strings.TrimSpace(req.Address)
	if len(req.Phone) < 6 || len(req.Phone) > 20 || req.Address == "" || len(req.Address) > 500 {
		return echo.NewHTTPError(http.StatusBadRequest, "A valid phone number and address are required")
	}
	if len(req.Items) == 0 || len(req.Items) > 30 {
		return echo.NewHTTPError(http.StatusBadRequest, "An order needs 1 to 30 dishes")
	}
	for _, item := range req.Items {
		if item.Quantity < 1 || item.Quantity > 50 {
			return echo.NewHTTPError(http.StatusBadRequest, "Quantity must be 1 to 50")
		}
	}

	accountID, _ := c.Get("admin_id").(int64)
	id, err := h.Repo.Create(c.Request().Context(),
		accountID, req.RestaurantID, req.Phone, req.Address, req.Items)
	if errors.Is(err, repositories.ErrItemUnavailable) {
		return echo.NewHTTPError(http.StatusConflict, err.Error())
	}
	if err != nil {
		log.Print("create order: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not place order")
	}
	return c.JSON(http.StatusCreated, map[string]int64{"id": id})
}

func (h *OrderHandler) list(c echo.Context, accountID, ownerID int64) error {
	orders, err := h.Repo.List(c.Request().Context(), accountID, ownerID)
	if err != nil {
		log.Print("list orders: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load orders")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": orders})
}

func (h *OrderHandler) Mine(c echo.Context) error {
	accountID, _ := c.Get("admin_id").(int64)
	if accountID == 0 {
		return echo.NewHTTPError(http.StatusUnauthorized, "Please log in")
	}
	return h.list(c, accountID, 0)
}

func (h *OrderHandler) All(c echo.Context) error {
	return h.list(c, 0, 0)
}

// ForOwner lists orders placed at the logged-in owner's restaurants.
func (h *OrderHandler) ForOwner(c echo.Context) error {
	ownerID, _ := c.Get("admin_id").(int64)
	if role, _ := c.Get("admin_role").(string); role != "owner" || ownerID == 0 {
		return echo.NewHTTPError(http.StatusForbidden, "Owner account required")
	}
	return h.list(c, 0, ownerID)
}

func (h *OrderHandler) UpdateStatus(c echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid order ID")
	}
	var req struct {
		Status string `json:"status"`
	}
	statuses := []string{"pending", "preparing", "delivering", "delivered", "cancelled"}
	if err := c.Bind(&req); err != nil || !slices.Contains(statuses, req.Status) {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid status")
	}

	found, err := h.Repo.UpdateStatus(c.Request().Context(), id, req.Status)
	if err != nil {
		log.Print("update order: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not update order")
	}
	if !found {
		return echo.NewHTTPError(http.StatusNotFound, "Order not found")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Status updated"})
}


