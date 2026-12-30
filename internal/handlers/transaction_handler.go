package handlers

import (
	"encoding/json"
	"log"
	"net/http"

	"github.com/labstack/echo/v4"
)

func (h *OrderHandler) Transactions(c echo.Context) error {
	return h.transactions(c, 0)
}

func (h *OrderHandler) OwnerTransactions(c echo.Context) error {
	ownerID, _ := c.Get("admin_id").(int64)
	if role, _ := c.Get("admin_role").(string); role != "owner" || ownerID == 0 {
		return echo.NewHTTPError(http.StatusForbidden, "Owner account required")
	}
	return h.transactions(c, ownerID)
}

// transactions lists paid and refunded orders for a day or month.
func (h *OrderHandler) transactions(c echo.Context, ownerID int64) error {
	period := c.QueryParam("date")
	if len(period) != 7 && len(period) != 10 {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a day or month")
	}

	var rows json.RawMessage
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`SELECT COALESCE(json_agg(t), '[]') FROM (
			SELECT o.id,
				to_char(o.created_at AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD HH24:MI') AS time,
				r.name AS restaurant,
				COALESCE(o.payment_provider, 'cash') AS method,
				COALESCE(o.transaction_id, '-') AS transaction,
				o.total AS amount,
				o.payment_status AS status
			FROM orders o
			JOIN restaurants r ON r.id = o.restaurant_id
			WHERE o.payment_status <> 'unpaid'
			  AND to_char(o.created_at AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') LIKE $1::text || '%'
			  AND ($2::bigint = 0 OR r.owner_id = $2)
			ORDER BY o.id DESC
		) t`,
		period, ownerID).Scan(&rows)
	if err != nil {
		log.Print("transactions: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load transactions")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": rows})
}