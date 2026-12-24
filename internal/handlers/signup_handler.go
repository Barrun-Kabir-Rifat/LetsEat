package handlers

import (
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/labstack/echo/v4"
)

// SignUp creates a customer account. Anyone can call it.
func (h *AdminHandler) SignUp(c echo.Context) error {
	var req struct {
		Username string `json:"username"`
		Email    string `json:"email"`
		Password string `json:"password"`
		Owner    string `json:"owner"` // "on" when the box is ticked
	}
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}

	account, err := h.Service.RegisterCustomer(
		c.Request().Context(), req.Username, req.Email, req.Password)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) {
			if pgErr.Code == "23505" {
				return echo.NewHTTPError(http.StatusConflict, "Username or email is already taken")
			}
			return echo.NewHTTPError(http.StatusInternalServerError, "Could not create account")
		}
		return echo.NewHTTPError(http.StatusBadRequest, err.Error())
	}
	
		if req.Owner == "on" {
		_, err := h.Service.Repo.DB.Exec(c.Request().Context(),
			`UPDATE admins SET role = 'owner' WHERE id = $1`, account.ID)
		if err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError,
				"Account created, but owner setup failed. Contact the admin")
		}
		account.Role = "owner"
	}

	return c.JSON(http.StatusCreated, map[string]any{
		"message": "Account created",
		"user":    account,
	})
}