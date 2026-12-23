package services

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log"
	"os"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// RequestPasswordReset emails a link if the address has an account.
// It works in the background, so the response time doesn't reveal
// whether the account exists.
func (s *AdminService) RequestPasswordReset(email string) {
	email = strings.TrimSpace(email)

	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()

		account, err := s.Repo.GetByEmail(ctx, email)
		if err != nil || account.Email == nil {
			return
		}

		secret := make([]byte, 32)
		if _, err := rand.Read(secret); err != nil {
			log.Print("password reset: ", err)
			return
		}
		token := hex.EncodeToString(secret)

		err = s.Repo.SaveResetToken(ctx, account.ID, hashToken(token),
			time.Now().Add(30*time.Minute))
		if err != nil {
			log.Print("password reset: ", err)
			return
		}

		link := os.Getenv("APP_URL") + "/reset-password?token=" + token
		body := "Hello " + account.Username + ",\n\n" +
			"Open this link to set a new password. It expires in 30 minutes.\n\n" +
			link + "\n\n" +
			"If you didn't ask for this, you can ignore this email."

		if err := SendEmail(*account.Email, "Reset your LetsEat password", body); err != nil {
			log.Print("password reset email: ", err)
		}
	}()
}

func (s *AdminService) ResetPassword(
	ctx context.Context,
	token, password string,
) error {
	if len(password) < 8 {
		return errors.New("password must contain at least 8 characters")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	ok, err := s.Repo.ResetPassword(ctx, hashToken(token), string(hash))
	if err != nil {
		log.Print("password reset: ", err)
		return errors.New("could not reset password")
	}
	if !ok {
		return errors.New("this link is invalid or has expired")
	}
	return nil
}