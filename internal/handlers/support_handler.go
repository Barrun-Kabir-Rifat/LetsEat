package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v4"
)

type SupportHandler struct {
	DB *pgxpool.Pool
}

func (h *SupportHandler) json(c echo.Context, query string, args ...any) error {
	var rows json.RawMessage
	err := h.DB.QueryRow(c.Request().Context(),
		`SELECT COALESCE(json_agg(t), '[]') FROM (`+query+`) t`, args...).Scan(&rows)
	if err != nil {
		log.Print("support: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load messages")
	}
	return c.JSON(http.StatusOK, map[string]any{"data": rows})
}

const thread = `SELECT id, sender, body, created_at FROM support_messages
	WHERE account_id::text = $1::text ORDER BY id`

// Mine shows the logged-in user's conversation.
func (h *SupportHandler) Mine(c echo.Context) error {
	id, _ := c.Get("admin_id").(int64)
	return h.json(c, `SELECT id, sender, body, created_at FROM support_messages
		WHERE account_id = $1 ORDER BY id`, id)
}

// Waiting lists users who asked for a person, for admins.
func (h *SupportHandler) Waiting(c echo.Context) error {
	return h.json(c, `SELECT a.id, a.username, MAX(m.created_at) AS last_at
		FROM support_messages m JOIN admins a ON a.id = m.account_id
		GROUP BY a.id, a.username
		HAVING bool_or(m.needs_human)
		ORDER BY last_at`)
}

func (h *SupportHandler) Thread(c echo.Context) error {
	return h.json(c, thread, c.Param("id"))
}

func readMessage(c echo.Context) (string, bool, error) {
	var req struct {
		Body  string `json:"body"`
		Human bool   `json:"human"`
	}
	if err := c.Bind(&req); err != nil {
		return "", false, echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}
	req.Body = strings.TrimSpace(req.Body)
	if req.Body == "" || len([]rune(req.Body)) > 1000 {
		return "", false, echo.NewHTTPError(http.StatusBadRequest, "Write 1 to 1000 characters")
	}
	return req.Body, req.Human, nil
}

// Send saves a user's message, at most 20 every 10 minutes.
func (h *SupportHandler) Send(c echo.Context) error {
	body, human, err := readMessage(c)
	if err != nil {
		return err
	}
	result, err := h.DB.Exec(c.Request().Context(),
		`INSERT INTO support_messages (account_id, sender, body, needs_human)
		 SELECT $1::bigint, 'user', $2::text, $3::boolean
		 WHERE (SELECT COUNT(*) FROM support_messages WHERE account_id = $1
			AND sender = 'user' AND created_at > NOW() - INTERVAL '10 minutes') < 20`,
		c.Get("admin_id"), body, human)
	if err != nil {
		log.Print("support: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not send")
	}
	if result.RowsAffected() != 1 {
		return echo.NewHTTPError(http.StatusTooManyRequests, "Too many messages. Try again later")
	}
		h.answer(c.Request().Context(), c.Get("admin_id"), human)
	return c.JSON(http.StatusCreated, map[string]string{"message": "Sent"})
}

// Reply saves an admin's answer and closes the request for a person.
func (h *SupportHandler) Reply(c echo.Context) error {
	body, _, err := readMessage(c)
	if err != nil {
		return err
	}
	_, err = h.DB.Exec(c.Request().Context(),
		`WITH done AS (
			UPDATE support_messages SET needs_human = FALSE WHERE account_id::text = $1::text
		)
		INSERT INTO support_messages (account_id, sender, body)
		SELECT id, 'admin', $2 FROM admins WHERE id::text = $1::text`,
		c.Param("id"), body)
	if err != nil {
		log.Print("support: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not reply")
	}
		
	return c.JSON(http.StatusCreated, map[string]string{"message": "Sent"})
}