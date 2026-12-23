package services

import (
	"context"
	"errors"
	"net/mail"
	"strings"
	"time"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/models"
	"github.com/Barrun-Kabir-Rifat/letseat/internal/repositories"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type AdminService struct {
	Repo      *repositories.AdminRepository
	JWTSecret []byte
}

type AdminClaims struct {
	AdminID  int64  `json:"admin_id"`
	Username string `json:"username"`
	Role     string `json:"role"`
	jwt.RegisteredClaims
}

func NewAdminService(
	repo *repositories.AdminRepository,
	jwtSecret string,
) *AdminService {
	return &AdminService{Repo: repo, JWTSecret: []byte(jwtSecret)}
}

// hashPassword checks the username and password, then hashes the password.
func hashPassword(username, password string) (string, error) {
	if username == "" {
		return "", errors.New("username is required")
	}
	if strings.Contains(username, "@") {
		return "", errors.New("username must not contain @")
	}
	if len(username) > 50 {
		return "", errors.New("username must not exceed 50 characters")
	}
	if len(password) < 8 {
		return "", errors.New("password must contain at least 8 characters")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	return string(hash), err
}

// Register creates an admin.
func (s *AdminService) Register(
	ctx context.Context,
	username, password string,
) (*models.Admin, error) {
	username = strings.TrimSpace(username)
	hash, err := hashPassword(username, password)
	if err != nil {
		return nil, err
	}
	return s.Repo.Create(ctx, username, hash)
}

// RegisterCustomer creates a normal user.
func (s *AdminService) RegisterCustomer(
	ctx context.Context,
	username, email, password string,
) (*models.Admin, error) {
	username = strings.TrimSpace(username)
	email = strings.ToLower(strings.TrimSpace(email))

	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email || len(email) > 254 {
		return nil, errors.New("a valid email is required")
	}
	hash, err := hashPassword(username, password)
	if err != nil {
		return nil, err
	}
		account, err := s.Repo.CreateCustomer(ctx, username, email, hash)
	if err != nil {
		return nil, err
	}
	s.sendVerification(account)
	return account, nil
}

func (s *AdminService) Login(
	ctx context.Context,
	username, password string,
) (string, error) {
	invalid := errors.New("invalid username or password")

	account, err := s.Repo.GetByUsername(ctx, strings.TrimSpace(username))
	if err != nil {
		return "", invalid
	}
	if bcrypt.CompareHashAndPassword(
		[]byte(account.PasswordHash), []byte(password)) != nil {
		return "", invalid
	}

		if account.Role != "admin" {
		verified, err := s.Repo.IsEmailVerified(ctx, account.ID)
		if err != nil {
			return "", err
		}
		if !verified {
			s.sendVerification(account)
			return "", ErrEmailNotVerified
		}
	}

	claims := AdminClaims{
		AdminID:  account.ID,
		Username: account.Username,
		Role:     account.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        uuid.NewString(),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(24 * time.Hour)),
			Issuer:    "letseat-api",
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(s.JWTSecret)
}

func (s *AdminService) Logout(
	ctx context.Context,
	jti string,
	expiresAt time.Time,
) error {
	if jti == "" {
		return errors.New("invalid token ID")
	}
	return s.Repo.RevokeToken(ctx, jti, expiresAt)
}