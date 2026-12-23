package repositories

import (
	"context"
	"time"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/models"
)

func (r *AdminRepository) GetByEmail(
	ctx context.Context,
	email string,
) (*models.Admin, error) {
	return scanAccount(r.DB.QueryRow(ctx,
		`SELECT `+accountColumns+`
		 FROM admins
		 WHERE LOWER(email) = LOWER($1)`,
		email))
}

// SaveResetToken replaces any earlier link for this account.
func (r *AdminRepository) SaveResetToken(
	ctx context.Context,
	accountID int64,
	tokenHash string,
	expiresAt time.Time,
) error {
	tx, err := r.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err = tx.Exec(ctx,
		`DELETE FROM password_resets WHERE account_id = $1`,
		accountID); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx,
		`INSERT INTO password_resets (token_hash, account_id, expires_at)
		 VALUES ($1, $2, $3)`,
		tokenHash, accountID, expiresAt); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// ResetPassword uses up the link and changes the password in one step.
// It returns false if the link is wrong, expired or already used.
func (r *AdminRepository) ResetPassword(
	ctx context.Context,
	tokenHash, passwordHash string,
) (bool, error) {
	result, err := r.DB.Exec(ctx,
		`WITH used AS (
			DELETE FROM password_resets
			WHERE token_hash = $1 AND expires_at > NOW()
			RETURNING account_id
		)
		UPDATE admins
		SET password_hash = $2, updated_at = NOW()
		FROM used
		WHERE admins.id = used.account_id`,
		tokenHash, passwordHash)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() == 1, nil
}