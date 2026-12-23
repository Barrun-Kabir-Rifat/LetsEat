package services

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log"
	"os"
	"time"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/models"
)

var ErrEmailNotVerified = errors.New(
	"please verify your email first. We sent you a new link")

// sendVerification emails a link in the background.
func (s *AdminService) sendVerification(account *models.Admin) {
	if account.Email == nil {
		return
	}

	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()

		secret := make([]byte, 32)
		if _, err := rand.Read(secret); err != nil {
			log.Print("verification: ", err)
			return
		}
		token := hex.EncodeToString(secret)

		err := s.Repo.SaveVerification(ctx, account.ID, hashToken(token),
			time.Now().Add(24*time.Hour))
		if err != nil {
			log.Print("verification: ", err)
			return
		}

		body := "Hello " + account.Username + ",\n\n" +
			"Open this link to verify your email. It expires in 24 hours.\n\n" +
			os.Getenv("APP_URL") + "/verify-email?token=" + token + "\n\n" +
			"If you didn't create this account, ignore this email."

		if err := SendEmail(*account.Email, "Verify your LetsEat email", body); err != nil {
			log.Print("verification email: ", err)
		}
	}()
}

func (s *AdminService) VerifyEmail(ctx context.Context, token string) error {
	ok, err := s.Repo.VerifyEmail(ctx, hashToken(token))
	if err != nil {
		log.Print("verification: ", err)
		return errors.New("could not verify email")
	}
	if !ok {
		return errors.New("this link is invalid or has expired")
	}
	return nil
}