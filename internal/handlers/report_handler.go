package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/labstack/echo/v4"
)

// DailyReport covers every restaurant, for admins.
func (h *OrderHandler) DailyReport(c echo.Context) error {
	return h.report(c, 0)
}

// OwnerDailyReport covers only the logged-in owner's restaurants.
func (h *OrderHandler) OwnerDailyReport(c echo.Context) error {
	ownerID, _ := c.Get("admin_id").(int64)
	if role, _ := c.Get("admin_role").(string); role != "owner" || ownerID == 0 {
		return echo.NewHTTPError(http.StatusForbidden, "Owner account required")
	}
	return h.report(c, ownerID)
}

// report sums a day or month of orders for each restaurant.
func (h *OrderHandler) report(c echo.Context, ownerID int64) error {
	date := c.QueryParam("date")
	_, dayErr := time.Parse("2006-01-02", date)
	_, monthErr := time.Parse("2006-01", date)
	if dayErr != nil && monthErr != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a valid day or month")
	}

	var rows json.RawMessage
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`SELECT COALESCE(json_agg(t), '[]') FROM (
			SELECT r.id, r.name AS restaurant,
				COUNT(*) AS orders,
				COUNT(*) FILTER (WHERE o.status = 'delivered') AS delivered,
				COUNT(*) FILTER (WHERE o.status = 'cancelled') AS cancelled,
				COALESCE(SUM(o.total) FILTER (WHERE o.status = 'delivered'), 0) AS sales,
				COALESCE(SUM(o.total) FILTER (WHERE o.status = 'delivered'
					AND o.payment_method = 'cod'), 0) AS cash,
				COALESCE(SUM(o.total) FILTER (WHERE o.payment_method = 'online'
					AND o.payment_status <> 'unpaid'), 0) AS online,
				COALESCE(SUM(o.total) FILTER (WHERE o.payment_status = 'refunded'), 0) AS refunded,
				COALESCE(SUM(o.total) FILTER (WHERE o.payment_status = 'paid'
					AND o.status <> 'delivered'), 0) AS held,
				COALESCE(SUM(o.service_charge + o.platform_fee - o.discount)
					FILTER (WHERE o.status = 'delivered'), 0) AS letseat,
				COALESCE(SUM(o.total - o.service_charge - o.platform_fee + o.discount)
					FILTER (WHERE o.status = 'delivered' AND o.payment_method = 'online'), 0) AS pay_restaurant,
				COALESCE(SUM(o.service_charge + o.platform_fee - o.discount)
					FILTER (WHERE o.status = 'delivered' AND o.payment_method = 'cod'), 0) AS restaurant_owes
			FROM orders o
			JOIN restaurants r ON r.id = o.restaurant_id
			WHERE to_char(o.created_at AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') LIKE $1::text || '%'
			  AND ($2::bigint = 0 OR r.owner_id = $2)
			GROUP BY r.id, r.name
			ORDER BY r.name
		) t`,
		date, ownerID).Scan(&rows)
	if err != nil {
		log.Print("daily report: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load report")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": rows})
}   