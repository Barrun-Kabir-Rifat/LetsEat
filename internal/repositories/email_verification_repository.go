package repositories

import (
	"context"
	"time"
)

func (r *AdminRepository) SaveVerification(
	ctx context.Context,
	accountID int64,
	tokenHash string,
	expiresAt time.Time,
) error {
	_, err := r.DB.Exec(ctx,
		`INSERT INTO email_verifications (token_hash, account_id, expires_at)
		 VALUES ($1, $2, $3)`,
		tokenHash, accountID, expiresAt)
	return err
}

// VerifyEmail uses up the link and marks the account verified.
// It returns false if the link is wrong, expired or already used.
func (r *AdminRepository) VerifyEmail(
	ctx context.Context,
	tokenHash string,
) (bool, error) {
	result, err := r.DB.Exec(ctx,
		`WITH used AS (
			DELETE FROM email_verifications
			WHERE token_hash = $1 AND expires_at > NOW()
			RETURNING account_id
		)
		UPDATE admins
		SET email_verified = TRUE, updated_at = NOW()
		FROM used
		WHERE admins.id = used.account_id`,
		tokenHash)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() == 1, nil
}

func (r *AdminRepository) IsEmailVerified(
	ctx context.Context,
	accountID int64,
) (bool, error) {
	var verified bool
	err := r.DB.QueryRow(ctx,
		`SELECT email_verified FROM admins WHERE id = $1`,
		accountID).Scan(&verified)
	return verified, err
}