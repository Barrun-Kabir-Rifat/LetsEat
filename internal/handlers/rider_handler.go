package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"

	"github.com/labstack/echo/v4"
	"golang.org/x/crypto/bcrypt"
)

func hasRole(c echo.Context, role string) bool {
	r, _ := c.Get("admin_role").(string)
	return r == role
}

func (h *OrderHandler) rows(c echo.Context, query string) error {
	var data json.RawMessage
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`SELECT COALESCE(json_agg(t), '[]') FROM (`+query+`) t`,
		c.Get("admin_id")).Scan(&data)
	if err != nil {
		log.Print("rider: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": data})
}

// changed runs an update that must affect exactly one row.
func (h *OrderHandler) changed(c echo.Context, fail, query string, args ...any) error {
	result, err := h.Repo.DB.Exec(c.Request().Context(), query, args...)
	if err != nil {
		log.Print("rider: ", err)
		return echo.NewHTTPError(http.StatusBadRequest, fail)
	}
	if result.RowsAffected() != 1 {
		return echo.NewHTTPError(http.StatusConflict, fail)
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Done"})
}

// Riders lists the riders of the logged-in owner's restaurants.
func (h *OrderHandler) Riders(c echo.Context) error {
	return h.rows(c, `SELECT a.id, a.username, a.phone, a.rider_of, r.name AS restaurant
		FROM admins a JOIN restaurants r ON r.id = a.rider_of
		WHERE a.role = 'rider' AND r.owner_id = $1 ORDER BY a.username`)
}

func (h *OrderHandler) AddRider(c echo.Context) error {
	var req struct {
		Username     string `json:"username"`
		Password     string `json:"password"`
		Phone        string `json:"phone"`
		RestaurantID int64  `json:"restaurant_id"`
	}
	if err := c.Bind(&req); err != nil || !hasRole(c, "owner") {
		return echo.NewHTTPError(http.StatusForbidden, "Owner account required")
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || len(req.Username) > 50 || strings.Contains(req.Username, "@") ||
		len(req.Password) < 8 || len(req.Phone) > 20 {
		return echo.NewHTTPError(http.StatusBadRequest, "Check the username, phone and password (8+ characters)")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Use a shorter password")
	}
	// riders have no email, so they are marked as verified
	return h.changed(c, "Username is taken, or this isn't your restaurant",
		`INSERT INTO admins (username, password_hash, role, phone, rider_of, email_verified)
		 SELECT $1::text, $2::text, 'rider', $3::text, r.id, TRUE FROM restaurants r
		 WHERE r.id = $4 AND r.owner_id = $5
		   AND NOT EXISTS (SELECT 1 FROM admins WHERE LOWER(username) = LOWER($1::text))`,
		req.Username, string(hash), req.Phone, req.RestaurantID, c.Get("admin_id"))
}

func (h *OrderHandler) RemoveRider(c echo.Context) error {
	return h.changed(c, "Rider not found",
		`UPDATE admins a SET rider_of = NULL FROM restaurants r
		 WHERE a.id::text = $1 AND a.rider_of = r.id AND r.owner_id = $2`,
		c.Param("id"), c.Get("admin_id"))
}

// Assignments shows which rider has each of the owner's orders.
func (h *OrderHandler) Assignments(c echo.Context) error {
	return h.rows(c, `SELECT o.id AS order_id, o.rider_id, a.username AS rider
		FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
		JOIN admins a ON a.id = o.rider_id WHERE r.owner_id = $1`)
}

func (h *OrderHandler) Assign(c echo.Context) error {
	var req struct {
		RiderID int64 `json:"rider_id"`
	}
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a rider")
	}
	return h.changed(c, "Accept the order first, then choose one of its restaurant's riders",
		`WITH assigned AS (
			UPDATE orders o SET rider_id = a.id FROM admins a, restaurants r
			WHERE o.id::text = $1 AND a.id = $2 AND a.role = 'rider'
			  AND a.rider_of = o.restaurant_id AND r.id = o.restaurant_id
			  AND r.owner_id = $3 AND o.status IN ('preparing', 'delivering')
			RETURNING o.id, a.id AS rider_id
		)
		INSERT INTO notifications (account_id, message, link)
		SELECT rider_id, format('Order #%s was assigned to you', id), '/rider' FROM assigned`,
		c.Param("id"), req.RiderID, c.Get("admin_id"))
}

// RiderOrders lists the rider's active orders, without the delivery code.
func (h *OrderHandler) RiderOrders(c echo.Context) error {
	return h.rows(c, `SELECT o.id, o.status, o.address, o.phone, o.total, o.payment_method,
			r.name AS restaurant, c.username AS customer
		FROM orders o
		JOIN admins me ON me.id = o.rider_id AND me.rider_of = o.restaurant_id
		JOIN restaurants r ON r.id = o.restaurant_id
		JOIN admins c ON c.id = o.account_id
		WHERE o.rider_id = $1 AND o.status IN ('preparing', 'delivering')
		ORDER BY o.id`)
}

const mine = ` AND o.rider_id = $2 AND EXISTS (SELECT 1 FROM admins a
	WHERE a.id = $2 AND a.rider_of = o.restaurant_id)`

func (h *OrderHandler) PickUp(c echo.Context) error {
	return h.changed(c, "This order can't be picked up",
		`UPDATE orders o SET status = 'delivering'
		 WHERE o.id::text = $1 AND o.status = 'preparing'`+mine,
		c.Param("id"), c.Get("admin_id"))
}

func (h *OrderHandler) Deliver(c echo.Context) error {
	var req struct {
		Code string `json:"code"`
	}
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Enter the code")
	}
	// check it is this rider's order before counting a code attempt
	var id int64
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`SELECT o.id FROM orders o WHERE o.id::text = $1 AND o.status = 'delivering'`+mine,
		c.Param("id"), c.Get("admin_id")).Scan(&id)
	if err != nil {
		return echo.NewHTTPError(http.StatusForbidden, "This isn't your delivery")
	}
	if !h.codeMatches(c, id, strings.TrimSpace(req.Code)) {
		return echo.NewHTTPError(http.StatusBadRequest, "Wrong code, or too many tries")
	}
	ok, err := h.Repo.UpdateStatus(c.Request().Context(), id, "delivered", "")
	if err != nil || !ok {
		return echo.NewHTTPError(http.StatusConflict, "Could not mark delivered")
	}
	h.emailInvoice(id, "cod")
	return c.JSON(http.StatusOK, map[string]string{"message": "Delivered"})
}

// History lists the rider's finished orders, without customer contact details.
func (h *OrderHandler) History(c echo.Context) error {
	return h.rows(c, `SELECT o.id, o.status, o.total, o.payment_method, r.name AS restaurant,
			(SELECT MAX(created_at) FROM order_events e WHERE e.order_id = o.id) AS finished_at
		FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
		WHERE o.rider_id = $1 AND o.status IN ('delivered', 'cancelled')
		ORDER BY o.id DESC LIMIT 100`)
}