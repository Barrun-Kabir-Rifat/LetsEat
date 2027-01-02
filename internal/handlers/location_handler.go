package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/repositories"
	"github.com/labstack/echo/v4"
)

func (h *OrderHandler) Locations(c echo.Context) error {
	var data json.RawMessage
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`SELECT COALESCE(json_agg(t), '[]') FROM (
			SELECT id, latitude, longitude FROM restaurants WHERE latitude IS NOT NULL) t`).Scan(&data)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load locations")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": data})
}

func (h *OrderHandler) SetLocation(c echo.Context) error {
	var req struct {
		Latitude  *float64 `json:"latitude"`
		Longitude *float64 `json:"longitude"`
	}
	if err := c.Bind(&req); err != nil || !repositories.ValidPoint(req.Latitude, req.Longitude) {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a point on the map")
	}
	_, err := h.Repo.DB.Exec(c.Request().Context(),
		`UPDATE restaurants SET latitude = $2, longitude = $3 WHERE id::text = $1`,
		c.Param("id"), req.Latitude, req.Longitude)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not save location")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Location saved"})
}

func (h *OrderHandler) Quote(c echo.Context) error {
	id, err := strconv.ParseInt(c.QueryParam("restaurant_id"), 10, 64)
	lat, latErr := strconv.ParseFloat(c.QueryParam("lat"), 64)
	lng, lngErr := strconv.ParseFloat(c.QueryParam("lng"), 64)
	if err != nil || latErr != nil || lngErr != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a location")
	}
	km, charge, err := repositories.DeliveryQuote(c.Request().Context(), h.Repo.DB, id, &lat, &lng)
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Could not calculate the delivery charge")
	}
	return c.JSON(http.StatusOK, map[string]any{"distance_km": km, "delivery": charge})
}