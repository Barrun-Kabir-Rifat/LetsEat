package repositories

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

var ErrPromo = errors.New("this promo can't be used on this order")

func applyPromo(ctx context.Context, tx pgx.Tx, orderID, accountID int64, code string) error {
	if code == "" {
		return nil
	}
	// one order at a time per customer, so a promo can't be used twice
	if _, err := tx.Exec(ctx,
		`SELECT 1 FROM admins WHERE id = $1 FOR NO KEY UPDATE`, accountID); err != nil {
		return err
	}
	result, err := tx.Exec(ctx,
		`UPDATE orders o SET promo_code = p.code,
			discount = LEAST(ROUND((o.total - o.delivery_charge - o.service_charge
				- o.platform_fee) * p.percent / 100, 2), p.max_discount),
			total = o.total - LEAST(ROUND((o.total - o.delivery_charge - o.service_charge
				- o.platform_fee) * p.percent / 100, 2), p.max_discount)
		 FROM promos p
		 WHERE o.id = $1 AND p.code = UPPER($2::text) AND p.is_active
		   AND p.ends_on >= (NOW() AT TIME ZONE 'Asia/Dhaka')::date
		   AND (p.restaurant_id IS NULL OR p.restaurant_id = o.restaurant_id)
		   AND o.total - o.delivery_charge - o.service_charge - o.platform_fee >= p.min_food
		   AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.account_id = o.account_id
			AND x.promo_code = p.code AND x.status <> 'cancelled' AND x.id <> o.id)`,
		orderID, code)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return ErrPromo
	}
	return nil
}