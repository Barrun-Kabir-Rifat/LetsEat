package handlers

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/Barrun-Kabir-Rifat/letseat/internal/services"
)

// emailInvoice sends the invoice of a paid order in the background.
// method is "online" or "cod", so each order gets only one email.
func (h *OrderHandler) emailInvoice(orderID any, method string) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()

		var id int64
		var email, restaurant, total, transaction, items string
		err := h.Repo.DB.QueryRow(ctx,
			`SELECT o.id, COALESCE(a.email, ''), r.name, o.total::text,
				COALESCE(o.transaction_id, 'Cash'),
				(SELECT string_agg(format('%s x %s @ %s BDT', quantity, name, price), E'\n')
								 FROM order_items WHERE order_id = o.id)
				 || format(E'\n\nDelivery: %s BDT\nService: %s BDT\nPlatform: %s BDT',
					o.delivery_charge, o.service_charge, o.platform_fee)
									 || CASE WHEN o.discount > 0 THEN format(E'\nDiscount: -%s BDT', o.discount) ELSE '' END
			 FROM orders o
			 JOIN admins a ON a.id = o.account_id
			 JOIN restaurants r ON r.id = o.restaurant_id
			 WHERE o.id::text = $1::text AND o.payment_method = $2
			   AND o.payment_status = 'paid'`,
			fmt.Sprint(orderID), method).Scan(&id, &email, &restaurant, &total, &transaction, &items)
		if err != nil || email == "" {
			return
		}

		body := fmt.Sprintf("Payment complete (DEMO, not a real transaction)\n\n"+
			"Invoice for order #%d\nRestaurant: %s\n\n%s\n\nTotal: %s BDT\nPayment: %s",
			id, restaurant, items, total, transaction)

		subject := fmt.Sprintf("LetsEat invoice for order #%d", id)
		if err := services.SendEmail(email, subject, body); err != nil {
			log.Print("invoice email: ", err)
		}
	}()
}