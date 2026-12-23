package handlers

import (
	"net/http"

	"github.com/labstack/echo/v4"
)

func (h *AdminHandler) ForgotPassword(c echo.Context) error {
	var req struct {
		Email string `json:"email"`
	}
	if err := c.Bind(&req); err != nil || req.Email == "" {
		return echo.NewHTTPError(http.StatusBadRequest, "Email is required")
	}

	h.Service.RequestPasswordReset(req.Email)

	// same answer whether or not the account exists
	return c.JSON(http.StatusOK, map[string]string{
		"message": "If that email is registered, we sent a link",
	})
}

func (h *AdminHandler) ResetPassword(c echo.Context) error {
	var req struct {
		Token    string `json:"token"`
		Password string `json:"password"`
	}
	if err := c.Bind(&req); err != nil || req.Token == "" {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}

	if err := h.Service.ResetPassword(
		c.Request().Context(), req.Token, req.Password); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, err.Error())
	}

	return c.JSON(http.StatusOK, map[string]string{
		"message": "Password changed",
	})
} 
