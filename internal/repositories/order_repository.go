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
	phone, address string,
	items []models.OrderItem,
) (int64, error) {
	tx, err := r.DB.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	var orderID int64
	// total is temporary until the dishes are added
	err = tx.QueryRow(ctx,
		`INSERT INTO orders (account_id, restaurant_id, phone, address, total)
		 VALUES ($1, $2, $3, $4, 1) RETURNING id`,
		accountID, restaurantID, phone, address).Scan(&orderID)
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

	_, err = tx.Exec(ctx,
		`UPDATE orders SET total =
			(SELECT SUM(price * quantity) FROM order_items WHERE order_id = $1)
		 WHERE id = $1`,
		orderID)
	if err != nil {
		return 0, err
	}
	return orderID, tx.Commit(ctx)
}

// List returns one customer's orders, or every order when accountID is 0.
// List returns orders. Pass accountID for one customer's orders,
// ownerID for one owner's restaurants, or 0 for both to get everything.
func (r *OrderRepository) List(
	ctx context.Context,
	accountID, ownerID int64,
) ([]models.Order, error) {
	rows, err := r.DB.Query(ctx,
		`SELECT o.id, a.username, o.restaurant_id, r.name, o.phone, o.address,
			o.total::text, o.status, o.created_at,
			(SELECT json_agg(json_build_object(
				'menu_item_id', COALESCE(i.menu_item_id, 0), 'name', i.name,
				'price', i.price::text, 'quantity', i.quantity) ORDER BY i.id)
			 FROM order_items i WHERE i.order_id = o.id)
		 FROM orders o
		 JOIN admins a ON a.id = o.account_id
		 JOIN restaurants r ON r.id = o.restaurant_id
		 WHERE ($1::bigint = 0 OR o.account_id = $1)
		   AND ($2::bigint = 0 OR r.owner_id = $2)
		 ORDER BY o.created_at DESC`,
		accountID, ownerID)
	if err != nil {
		return nil, err
	}

	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.Order, error) {
		var o models.Order
		err := row.Scan(&o.ID, &o.Username, &o.RestaurantID, &o.RestaurantName,
			&o.Phone, &o.Address, &o.Total, &o.Status, &o.CreatedAt, &o.Items)
		return o, err
	})
}

func (r *OrderRepository) UpdateStatus(
	ctx context.Context,
	orderID int64,
	status string,
) (bool, error) {
	result, err := r.DB.Exec(ctx,
		`UPDATE orders SET status = $2 WHERE id = $1`,
		orderID, status)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() == 1, nil
}
