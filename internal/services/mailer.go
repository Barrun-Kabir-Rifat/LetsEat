package services

import (
	"errors"
	"net/smtp"
	"os"
	"strings"
)

// SendEmail sends a plain text email through Gmail.
func SendEmail(to, subject, body string) error {
	user := os.Getenv("SMTP_USER")
	password := os.Getenv("SMTP_PASSWORD")
	if user == "" || password == "" {
		return errors.New("email is not configured")
	}
	// line breaks here could be used to add extra headers
	if strings.ContainsAny(to+subject, "\r\n") {
		return errors.New("invalid email header")
	}

	message := "From: LetsEat <" + user + ">\r\n" +
		"To: " + to + "\r\n" +
		"Subject: " + subject + "\r\n" +
		"Content-Type: text/plain; charset=UTF-8\r\n" +
		"\r\n" +
		body + "\r\n"

	// SendMail encrypts the connection with STARTTLS
	auth := smtp.PlainAuth("", user, password, "smtp.gmail.com")
	return smtp.SendMail("smtp.gmail.com:587", auth, user, []string{to}, []byte(message))
}