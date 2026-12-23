package handlers

import (
	"encoding/base64"
	"io"
	"log"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v4"
)

type ProfileHandler struct {
	DB *pgxpool.Pool
}

type profile struct {
	Username string `json:"username"`
	Email    string `json:"email"`
	Role     string `json:"role"`
	FullName string `json:"full_name"`
	Phone    string `json:"phone"`
	Address  string `json:"address"`
	Avatar   string `json:"avatar"`
}

func (h *ProfileHandler) Get(c echo.Context) error {
	var p profile
	var avatar []byte
	var avatarType string

	err := h.DB.QueryRow(c.Request().Context(),
		`SELECT username, COALESCE(email, ''), role, full_name, phone, address,
			avatar, COALESCE(avatar_type, '')
		 FROM admins WHERE id = $1`,
		c.Get("admin_id")).Scan(&p.Username, &p.Email, &p.Role,
		&p.FullName, &p.Phone, &p.Address, &avatar, &avatarType)
	if err != nil {
		log.Print("get profile: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not load profile")
	}

	if len(avatar) > 0 {
		p.Avatar = "data:" + avatarType + ";base64," + base64.StdEncoding.EncodeToString(avatar)
	}
	return c.JSON(http.StatusOK, p)
}

func (h *ProfileHandler) Update(c echo.Context) error {
	var req profile
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Invalid request body")
	}
	req.FullName = strings.TrimSpace(req.FullName)
	req.Phone = strings.TrimSpace(req.Phone)
	req.Address = strings.TrimSpace(req.Address)

	if utf8.RuneCountInString(req.FullName) > 100 ||
		utf8.RuneCountInString(req.Phone) > 20 ||
		utf8.RuneCountInString(req.Address) > 500 {
		return echo.NewHTTPError(http.StatusBadRequest, "A field is too long")
	}

	_, err := h.DB.Exec(c.Request().Context(),
		`UPDATE admins SET full_name = $2, phone = $3, address = $4, updated_at = NOW()
		 WHERE id = $1`,
		c.Get("admin_id"), req.FullName, req.Phone, req.Address)
	if err != nil {
		log.Print("update profile: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not save profile")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Profile saved"})
}

func (h *ProfileHandler) UploadAvatar(c echo.Context) error {
	const maxSize = 2 << 20 // 2 MB

	// stop large uploads before they are read
	c.Request().Body = http.MaxBytesReader(c.Response(), c.Request().Body, maxSize+4096)

	header, err := c.FormFile("avatar")
	if err != nil || header.Size > maxSize {
		return echo.NewHTTPError(http.StatusBadRequest, "Choose a picture up to 2 MB")
	}
	file, err := header.Open()
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Could not read the picture")
	}
	defer file.Close()

	data, err := io.ReadAll(file)
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "Could not read the picture")
	}

	// check the file content, not just its name
	kind := http.DetectContentType(data)
	if kind != "image/jpeg" && kind != "image/png" && kind != "image/webp" {
		return echo.NewHTTPError(http.StatusBadRequest, "Use a JPG, PNG or WebP picture")
	}

	_, err = h.DB.Exec(c.Request().Context(),
		`UPDATE admins SET avatar = $2, avatar_type = $3, updated_at = NOW()
		 WHERE id = $1`,
		c.Get("admin_id"), data, kind)
	if err != nil {
		log.Print("save avatar: ", err)
		return echo.NewHTTPError(http.StatusInternalServerError, "Could not save the picture")
	}
	return c.JSON(http.StatusOK, map[string]string{"message": "Picture saved"})
}