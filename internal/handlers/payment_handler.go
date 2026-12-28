package handlers

import (
	"log"
	"net/http"
	"slices"

	"github.com/google/uuid"
	"github.com/labstack/echo/v4"
)

// Pay is a demo payment: no money moves and no account details are taken.
func (h *OrderHandler) Pay(c echo.Context) error {
	var req struct {
		Provider string `json:"provider"`
	}
	providers := []string{"bkash", "nagad", "rocket", "bank"}
	if err := c.Bind(&req); err != nil || !slices.Contains(providers, req.Provider) {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a payment method")
	}
	transactionID := "DEMO-" + uuid.NewString()[:18]

	result, err := h.Repo.DB.Exec(c.Request().Context(),
		`UPDATE orders SET payment_status = 'paid', transaction_id = $3,
			payment_provider = $4, paid_at = NOW(),
			expires_at = NOW() + INTERVAL '5 minutes'
		 WHERE id::text = $1 AND account_id = $2
		   AND payment_method = 'online' AND payment_status = 'unpaid'
		   AND status = 'pending' AND expires_at > NOW()`,
		c.Param("id"), c.Get("admin_id"), transactionID, req.Provider)
	if err != nil {
		log.Print("payment: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Payment failed")
	}
	if result.RowsAffected() != 1 {
		return echo.NewHTTPError(http.StatusConflict, "This order can't be paid")
	}
		h.emailInvoice(c.Param("id"), "online")

	return c.JSON(http.StatusOK, map[string]string{"transaction_id": transactionID})
}	