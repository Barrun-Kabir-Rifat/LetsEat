package repositories

import (
	"context"
	"errors"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/models"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrItemUnavailable = errors.New("a dish in your cart is not available")

type OrderRepository struct {
	DB *pgxpool.Pool
}

func NewOrderRepository(db *pgxpool.Pool) *OrderRepository {
	return &OrderRepository{DB: db}
}

// Create saves the order and its dishes together, or nothing at all.
func (r *OrderRepository) Create(
	ctx context.Context,
	accountID, restaurantID int64,
	phone, address, paymentMethod, promoCode string,
	items []models.OrderItem,
	lat, lng *float64,
) (int64, error) {
	tx, err := r.DB.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	// online orders get 15 minutes to pay; cash orders 5 minutes to be accepted
	var orderID int64
	err = tx.QueryRow(ctx,
		`INSERT INTO orders (account_id, restaurant_id, phone, address, total,
			payment_method, expires_at)
		 VALUES ($1, $2, $3, $4, 1, $5::text,
			NOW() + CASE WHEN $5::text = 'online'
				THEN INTERVAL '15 minutes' ELSE INTERVAL '5 minutes' END)
		 RETURNING id`,
		accountID, restaurantID, phone, address, paymentMethod).Scan(&orderID)
	if err != nil {
		return 0, err
	}

	for _, item := range items {
		result, err := tx.Exec(ctx,
			`INSERT INTO order_items (order_id, menu_item_id, name, price, quantity)
			 SELECT $1::bigint, m.id, m.name, m.price, $4::int
			 FROM menu_items m
			 JOIN restaurants r ON r.id = m.restaurant_id
			 WHERE m.id = $2 AND m.restaurant_id = $3
			   AND m.is_available AND r.is_active`,
			orderID, item.MenuItemID, restaurantID, item.Quantity)
		if err != nil {
			return 0, err
		}
		if result.RowsAffected() != 1 {
			return 0, ErrItemUnavailable
		}
	}
    km, delivery, err := DeliveryQuote(ctx, tx, restaurantID, lat, lng)
	if err != nil {
		return 0, err
	}
	if _, err = tx.Exec(ctx,
		`UPDATE orders SET latitude = $2, longitude = $3, distance_km = $4 WHERE id = $1`,
		orderID, lat, lng, km); err != nil {
		return 0, err
	}
	// add the charges to the food price
	_, err = tx.Exec(ctx,
		`UPDATE orders SET
			delivery_charge = $2::numeric,
			service_charge = ROUND(s.food * $3::numeric / 100, 2),
			platform_fee = $4::numeric,
			total = s.food + $2::numeric
				+ ROUND(s.food * $3::numeric / 100, 2) + $4::numeric
		 FROM (SELECT SUM(price * quantity) AS food
		       FROM order_items WHERE order_id = $1) s
		 WHERE id = $1`,
		orderID, delivery, ServicePercent, PlatformFee)
	if err != nil {
		return 0, err
	}

	if err := applyPromo(ctx, tx, orderID, accountID, promoCode); err != nil {
		return 0, err
	}
	return orderID, tx.Commit(ctx)
}

// List returns orders. Pass accountID for one customer's orders,
// ownerID for one owner's restaurants, or 0 for both to get everything.
func (r *OrderRepository) List(
	ctx context.Context,
	accountID, ownerID int64,
) ([]models.Order, error) {
	rows, err := r.DB.Query(ctx,
		`SELECT o.id, a.username, o.restaurant_id, r.name, o.phone, o.address,
			o.total::text, o.delivery_charge::text, o.service_charge::text,
			o.platform_fee::text, o.discount::text, o.promo_code,
			o.status, o.cancel_reason, o.payment_method, o.payment_status,
			COALESCE(o.transaction_id, ''), o.expires_at, o.created_at, o.due_at,
			CASE WHEN $1::bigint <> 0 THEN o.delivery_code ELSE '' END,
			(SELECT json_agg(json_build_object(
				'menu_item_id', COALESCE(i.menu_item_id, 0), 'name', i.name,
				'price', i.price::text, 'quantity', i.quantity) ORDER BY i.id)
			 FROM order_items i WHERE i.order_id = o.id),
			(SELECT json_agg(json_build_object(
				'status', e.status, 'note', e.note,
				'created_at', e.created_at) ORDER BY e.id)
			 FROM order_events e WHERE e.order_id = o.id)
		 FROM orders o
		 JOIN admins a ON a.id = o.account_id
		 JOIN restaurants r ON r.id = o.restaurant_id
		 WHERE ($1::bigint = 0 OR o.account_id = $1)
		   AND ($2::bigint = 0 OR (r.owner_id = $2
		        AND (o.payment_method = 'cod' OR o.payment_status <> 'unpaid')))
		 ORDER BY o.created_at DESC`,
		accountID, ownerID)
	if err != nil {
		return nil, err
	}

	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.Order, error) {
		var o models.Order
		err := row.Scan(&o.ID, &o.Username, &o.RestaurantID, &o.RestaurantName,
			&o.Phone, &o.Address, &o.Total, &o.DeliveryCharge, &o.ServiceCharge,
			&o.PlatformFee, &o.Discount, &o.PromoCode,
			&o.Status, &o.CancelReason, &o.PaymentMethod, &o.PaymentStatus,
			&o.TransactionID, &o.ExpiresAt, &o.CreatedAt, &o.DueAt,
			&o.DeliveryCode, &o.Items, &o.Events)
		return o, err
	})
}

// UpdateStatus only moves an order forward or cancels it.
// Delivered and cancelled orders are locked.
func (r *OrderRepository) UpdateStatus(
	ctx context.Context,
	orderID int64,
	status, reason string,
) (bool, error) {
	result, err := r.DB.Exec(ctx,
		`UPDATE orders SET status = $2::text,
			cancel_reason = CASE WHEN $2::text = 'cancelled' THEN $3::text ELSE '' END
		 WHERE id = $1
		   AND status NOT IN ('delivered', 'cancelled')
		   AND ($2::text = 'cancelled' OR (
			array_position(ARRAY['pending','preparing','delivering','delivered'], $2::text)
			> array_position(ARRAY['pending','preparing','delivering','delivered'], status::text)
			AND (payment_method = 'cod' OR payment_status = 'paid')
			AND (status <> 'pending' OR expires_at IS NULL OR expires_at > NOW())))`,
		orderID, status, reason)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() == 1, nil
}

// CancelExpired cancels pending orders whose time has run out.
func (r *OrderRepository) CancelExpired(ctx context.Context) error {
	_, err := r.DB.Exec(ctx,
		`UPDATE orders SET status = 'cancelled',
			cancel_reason = CASE
				WHEN payment_method = 'online' AND payment_status = 'unpaid'
				THEN 'Payment was not completed in time'
				ELSE 'The restaurant did not accept within 5 minutes'
			END
		 WHERE status = 'pending' AND expires_at <= NOW()`)
	return err
}