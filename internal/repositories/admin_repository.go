package repositories

import (
	"context"
	"time"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/models"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AdminRepository struct {
	DB *pgxpool.Pool
}

func NewAdminRepository(db *pgxpool.Pool) *AdminRepository {
	return &AdminRepository{DB: db}
}

const accountColumns = `id, username, email, password_hash, role, created_at, updated_at`

func scanAccount(row pgx.Row) (*models.Admin, error) {
	a := &models.Admin{}
	err := row.Scan(&a.ID, &a.Username, &a.Email, &a.PasswordHash,
		&a.Role, &a.CreatedAt, &a.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return a, nil
}

// Create makes an admin account.
func (r *AdminRepository) Create(
	ctx context.Context,
	username, passwordHash string,
) (*models.Admin, error) {
	return scanAccount(r.DB.QueryRow(ctx,
		`INSERT INTO admins (username, password_hash, role)
		 VALUES ($1, $2, 'admin')
		 RETURNING `+accountColumns,
		username, passwordHash))
}

// CreateCustomer makes a normal user account.
func (r *AdminRepository) CreateCustomer(
	ctx context.Context,
	username, email, passwordHash string,
) (*models.Admin, error) {
	return scanAccount(r.DB.QueryRow(ctx,
		`INSERT INTO admins (username, email, password_hash, role)
		 VALUES ($1, $2, $3, 'customer')
		 RETURNING `+accountColumns,
		username, email, passwordHash))
}

func (r *AdminRepository) GetByUsername(
	ctx context.Context,
	username string,
) (*models.Admin, error) {
	return scanAccount(r.DB.QueryRow(ctx,
		`SELECT `+accountColumns+`
		 FROM admins
				 WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)`,
		username))
}

func (r *AdminRepository) RevokeToken(
	ctx context.Context,
	jti string,
	expiresAt time.Time,
) error {
	_, err := r.DB.Exec(ctx,
		`INSERT INTO revoked_tokens (jti, expires_at)
		 VALUES ($1, $2)
		 ON CONFLICT (jti) DO NOTHING`,
		jti, expiresAt)
	return err
}

func (r *AdminRepository) IsTokenRevoked(
	ctx context.Context,
	jti string,
) (bool, error) {
	var revoked bool
	err := r.DB.QueryRow(ctx,
		`SELECT EXISTS (
			SELECT 1 FROM revoked_tokens
			WHERE jti = $1 AND expires_at > NOW()
		)`,
		jti).Scan(&revoked)
	return revoked, err
}