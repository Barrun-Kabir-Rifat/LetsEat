package handlers

import (
	"context"
	"log"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v4"
)

type OwnerHandler struct {
	DB *pgxpool.Pool
}

type ownerRestaurant struct {
	ID          int64  `json:"id" db:"id"`
	Name        string `json:"name" db:"name"`
	Address     string `json:"address" db:"address"`
	Phone       string `json:"phone" db:"phone"`
	Description string `json:"description" db:"description"`
	IsActive    bool   `json:"is_active" db:"is_active"`
}

// allow lets admins through, and owners only if the query finds their record.
func (h *OwnerHandler) allow(query string) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {
			switch role, _ := c.Get("admin_role").(string); role {
			case "admin":
				return next(c)
			case "owner":
				var owns bool
				err := h.DB.QueryRow(context.Background(), query,
					c.Param("id"), c.Get("admin_id")).Scan(&owns)
				if err == nil && owns {
					return next(c)
				}
			}
			return echo.NewHTTPError(http.StatusForbidden, "This is not your restaurant")
		}
	}
}

func (h *OwnerHandler) OwnsRestaurant() echo.MiddlewareFunc {
	return h.allow(`SELECT EXISTS(
		SELECT 1 FROM restaurants WHERE id = $1 AND owner_id = $2)`)
}

func (h *OwnerHandler) OwnsMenuItem() echo.MiddlewareFunc {
	return h.allow(`SELECT EXISTS(
		SELECT 1 FROM menu_items m
		JOIN restaurants r ON r.id = m.restaurant_id
		WHERE m.id = $1 AND r.owner_id = $2)`)
}

func (h *OwnerHandler) List(c echo.Context) error {
	rows, err := h.DB.Query(c.Request().Context(),
		`SELECT id, name, address, COALESCE(phone, '') AS phone,
			COALESCE(description, '') AS description, is_active
		 FROM restaurants WHERE owner_id = $1 ORDER BY id`,
		c.Get("admin_id"))
	var list []ownerRestaurant
	if err == nil {
		list, err = pgx.CollectRows(rows, pgx.RowToStructByName[ownerRestaurant])
	}
	if err != nil {
		log.Print("owner restaurants: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load restaurants")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": list})
}

// Save creates a restaurant, or updates one when the URL has an ID.
func (h *OwnerHandler) Save(c echo.Context) error {
	if role, _ := c.Get("admin_role").(string); role != "owner" {
		return echo.NewHTTPError(http.StatusForbidden, "Owner account required")
	}
	var r ownerRestaurant
	if err := c.Bind(&r); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}
	r.Name = strings.TrimSpace(r.Name)
	r.Address = strings.TrimSpace(r.Address)
	if r.Name == "" || r.Address == "" {
		return echo.NewHTTPError(http.StatusBadRequest, "Name and address are required")
	}

	query := `INSERT INTO restaurants (name, address, phone, description, owner_id, is_active)
		VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), $5, FALSE)`
	args := []any{r.Name, r.Address, r.Phone, r.Description, c.Get("admin_id")}
	if id := c.Param("id"); id != "" {
		// is_active is left alone, so owners can't approve themselves
		query = `UPDATE restaurants SET name = $1, address = $2,
			phone = NULLIF($3, ''), description = NULLIF($4, ''), updated_at = NOW()
			WHERE owner_id = $5 AND id = $6`
		args = append(args, id)
	}

	result, err := h.DB.Exec(c.Request().Context(), query, args...)
	if err != nil {
		log.Print("save restaurant: ", err)
		return echo.NewHTTPError(http.StatusBadRequest, "Could not save restaurant")
	}
	if result.RowsAffected() == 0 {
		return echo.NewHTTPError(http.StatusNotFound, "Restaurant not found")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Saved"})
}

func (h *OwnerHandler) OwnsOrder() echo.MiddlewareFunc {
	return h.allow(`SELECT EXISTS(
		SELECT 1 FROM orders o
		JOIN restaurants r ON r.id = o.restaurant_id
		WHERE o.id = $1 AND r.owner_id = $2)`)
}