package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
    "fmt"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v4"
	"context"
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

const thread = `SELECT id, sender, body, created_at, seen_at IS NOT NULL AS seen
	FROM support_messages WHERE account_id::text = $1::text ORDER BY id`

// markSeen marks the other side's messages as read.
func (h *SupportHandler) markSeen(c echo.Context, account string, fromUser bool) {
	_, err := h.DB.Exec(c.Request().Context(),
		`UPDATE support_messages SET seen_at = NOW()
		 WHERE account_id::text = $1::text AND seen_at IS NULL
		 AND (sender = 'user') = $2::boolean`,
		account, fromUser)
	if err != nil {
		log.Print("support: ", err)
	}
}

// Mine shows the logged-in user's conversation.
func (h *SupportHandler) Mine(c echo.Context) error {
	id := fmt.Sprint(c.Get("admin_id"))
	h.markSeen(c, id, false)
	return h.json(c, thread, id)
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
	h.markSeen(c, c.Param("id"), true)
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
		go h.answer(context.Background(), c.Get("admin_id"), human)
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

// Resume hands the user's chat back to the AI.
// Resume hands the chat back to the AI and answers an unanswered message.
func (h *SupportHandler) Resume(c echo.Context) error {
	var last string
	err := h.DB.QueryRow(c.Request().Context(),
		`WITH resumed AS (
			UPDATE support_messages SET needs_human = FALSE WHERE account_id = $1
		)
		SELECT COALESCE((SELECT sender FROM support_messages
			WHERE account_id = $1 ORDER BY id DESC LIMIT 1), '')`,
		c.Get("admin_id")).Scan(&last)
	if err != nil {
		log.Print("support: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not switch to AI")
	}
	if last == "user" {
		go h.answer(context.Background(), c.Get("admin_id"), false)
	}
	return c.NoContent(http.StatusNoContent)
}

// Clear deletes the logged-in user's chat history.
func (h *SupportHandler) Clear(c echo.Context) error {
	_, err := h.DB.Exec(c.Request().Context(),
		`DELETE FROM support_messages WHERE account_id = $1`, c.Get("admin_id"))
	if err != nil {
		log.Print("support: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not delete the chat")
	}
	return c.NoContent(http.StatusNoContent)
}