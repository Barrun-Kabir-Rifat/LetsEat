package handlers

import (
	"log"
	"net/http"

	"github.com/google/uuid"
	"github.com/labstack/echo/v4"
)

// Pay is a demo payment: no money moves and no card details are taken.
func (h *OrderHandler) Pay(c echo.Context) error {
		transactionID := "DEMO-" + uuid.NewString()[:18]

	result, err := h.Repo.DB.Exec(c.Request().Context(),
		`UPDATE orders SET payment_status = 'paid', transaction_id = $3,
			paid_at = NOW(), expires_at = NOW() + INTERVAL '5 minutes'
		 WHERE id::text = $1 AND account_id = $2
		   AND payment_method = 'online' AND payment_status = 'unpaid'
		   AND status = 'pending' AND expires_at > NOW()`,
		c.Param("id"), c.Get("admin_id"), transactionID)
	if err != nil {
		log.Print("payment: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Payment failed")
	}
	if result.RowsAffected() != 1 {
		return echo.NewHTTPError(http.StatusConflict, "This order can't be paid")
	}
	return c.JSON(http.StatusOK, map[string]string{"transaction_id": transactionID})
}