package handlers

import (
	"log"
	"net/http"

	"github.com/labstack/echo/v4"
)

// codeMatches counts each try and stops after 5.
func (h *OrderHandler) codeMatches(c echo.Context, orderID int64, code string) bool {
	var ok bool
	err := h.Repo.DB.QueryRow(c.Request().Context(),
		`UPDATE orders SET code_attempts = code_attempts + 1
		 WHERE id = $1 AND code_attempts < 5
		 RETURNING delivery_code = $2`,
		orderID, code).Scan(&ok)
	return err == nil && ok
}

// CancelLate lets a customer cancel an order that missed its time limit.
func (h *OrderHandler) CancelLate(c echo.Context) error {
	result, err := h.Repo.DB.Exec(c.Request().Context(),
		`UPDATE orders SET status = 'cancelled',
			cancel_reason = 'Cancelled by customer: order was late'
		 WHERE id::text = $1 AND account_id = $2
		   AND status IN ('preparing', 'delivering') AND due_at < NOW()`,
		c.Param("id"), c.Get("admin_id"))
	if err != nil {
		log.Print("cancel late order: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not cancel")
	}
	if result.RowsAffected() != 1 {
		return echo.NewHTTPError(http.StatusConflict, "This order can't be cancelled now")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Order cancelled"})
}