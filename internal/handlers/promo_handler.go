package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/labstack/echo/v4"
)

func (h *OrderHandler) listPromos(c echo.Context, all bool) error {
	var rows json.RawMessage
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`SELECT COALESCE(json_agg(t), '[]') FROM (
			SELECT p.*, COALESCE(r.name, 'All restaurants') AS restaurant
			FROM promos p LEFT JOIN restaurants r ON r.id = p.restaurant_id
			WHERE $1::boolean OR (p.is_active
				AND p.ends_on >= (NOW() AT TIME ZONE 'Asia/Dhaka')::date)
			ORDER BY p.id DESC
		) t`, all).Scan(&rows)
	if err != nil {
		log.Print("promos: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load promos")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": rows})
}

func (h *OrderHandler) Promos(c echo.Context) error    { return h.listPromos(c, false) }
func (h *OrderHandler) AllPromos(c echo.Context) error { return h.listPromos(c, true) }

func (h *OrderHandler) CreatePromo(c echo.Context) error {
	var p struct {
		Code         string  `json:"code"`
		Percent      int     `json:"percent"`
		MaxDiscount  float64 `json:"max_discount"`
		MinFood      float64 `json:"min_food"`
		RestaurantID int64   `json:"restaurant_id"` // 0 means all
		EndsOn       string  `json:"ends_on"`
	}
	if err := c.Bind(&p); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}
	p.Code = strings.ToUpper(strings.TrimSpace(p.Code))
	_, dateErr := time.Parse("2006-01-02", p.EndsOn)
	if len(p.Code) < 3 || len(p.Code) > 20 || p.Percent < 1 || p.Percent > 100 ||
		p.MaxDiscount <= 0 || p.MinFood < 0 || dateErr != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Check the promo details")
	}
	_, err := h.Repo.DB.Exec(c.Request().Context(),
		`INSERT INTO promos (code, percent, max_discount, min_food, restaurant_id, ends_on)
		 VALUES ($1, $2, $3, $4, NULLIF($5::bigint, 0), $6::text::date)`,
		p.Code, p.Percent, p.MaxDiscount, p.MinFood, p.RestaurantID, p.EndsOn)
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Could not save. Is the code already used?")
	}
	return c.JSON(http.StatusCreated, map[string]string{"message": "Promo created"})
}

// TogglePromo switches a promo on or off.
func (h *OrderHandler) TogglePromo(c echo.Context) error {
	_, err := h.Repo.DB.Exec(c.Request().Context(),
		`UPDATE promos SET is_active = NOT is_active WHERE id::text = $1`, c.Param("id"))
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not update")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Updated"})
}