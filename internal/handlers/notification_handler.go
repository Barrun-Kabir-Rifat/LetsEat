package handlers

import (
	"log"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v4"
)

type NotificationHandler struct {
	DB *pgxpool.Pool
}

type notification struct {
	ID        int64     `json:"id" db:"id"`
	Message   string    `json:"message" db:"message"`
	Link      string    `json:"link" db:"link"`
	IsRead    bool      `json:"is_read" db:"is_read"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}

func (h *NotificationHandler) List(c echo.Context) error {
	rows, err := h.DB.Query(c.Request().Context(),
		`SELECT id, message, link, is_read, created_at FROM notifications
		 WHERE account_id = $1 ORDER BY id DESC LIMIT 20`,
		c.Get("admin_id"))
	var list []notification
	if err == nil {
		list, err = pgx.CollectRows(rows, pgx.RowToStructByName[notification])
	}
	if err != nil {
		log.Print("notifications: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load notifications")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": list})
}

func (h *NotificationHandler) MarkRead(c echo.Context) error {
	_, err := h.DB.Exec(c.Request().Context(),
		`UPDATE notifications SET is_read = TRUE WHERE account_id = $1`,
		c.Get("admin_id"))
	if err != nil {
		log.Print("notifications: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not update")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Read"})
}