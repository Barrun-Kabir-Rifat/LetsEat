package handlers

import (
	"io"
	"log"
	"net/http"
	"strconv"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/labstack/echo/v4"
)

type ImageHandler struct {
	DB *pgxpool.Pool
}

// table is always a fixed name from main.go, never user input.
func (h *ImageHandler) Get(table string) echo.HandlerFunc {
	return func(c echo.Context) error {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil {
			return echo.ErrNotFound
		}
		var data []byte
		var kind string
		err = h.DB.QueryRow(c.Request().Context(),
			`SELECT data, type FROM `+table+` WHERE id = $1`, id).Scan(&data, &kind)
		if err != nil {
			return echo.ErrNotFound
		}
		c.Response().Header().Set("Cache-Control", "no-cache")
		c.Response().Header().Set("X-Content-Type-Options", "nosniff")
		return c.Blob(http.StatusOK, kind, data)
	}
}

func (h *ImageHandler) Upload(table string) echo.HandlerFunc {
	return func(c echo.Context) error {
		const maxSize = 2 << 20 // 2 MB
		c.Request().Body = http.MaxBytesReader(c.Response(), c.Request().Body, maxSize+4096)

		header, err := c.FormFile("image")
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
		kind := http.DetectContentType(data)
		if kind != "image/jpeg" && kind != "image/png" && kind != "image/webp" {
			return echo.NewHTTPError(http.StatusBadRequest, "Use a JPG, PNG or WebP picture")
		}

		_, err = h.DB.Exec(c.Request().Context(),
			`INSERT INTO `+table+` (id, data, type) VALUES ($1, $2, $3)
			 ON CONFLICT (id) DO UPDATE SET data = $2, type = $3`,
			c.Param("id"), data, kind)
		if err != nil {
			log.Print("save image: ", err)
			return echo.NewHTTPError(http.StatusBadRequest, "Could not save the picture")
		}
		return c.JSON(http.StatusOK, map[string]string{"message": "Picture saved"})
	}
}