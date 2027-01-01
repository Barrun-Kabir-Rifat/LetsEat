package models

import "time"

type OrderItem struct {
	MenuItemID int64  `json:"menu_item_id"`
	Name       string `json:"name"`
	Price      string `json:"price"`
	Quantity   int    `json:"quantity"`
}



type OrderEvent struct {
	Status    string    `json:"status"`
	Note      string    `json:"note"`
	CreatedAt time.Time `json:"created_at"`
}

type Order struct {
	ID             int64        `json:"id"`
	Username       string       `json:"username"`
	RestaurantID   int64        `json:"restaurant_id"`
	RestaurantName string       `json:"restaurant_name"`
	Phone          string       `json:"phone"`
	Address        string       `json:"address"`
	Total          string       `json:"total"`
	Status         string       `json:"status"`
	CancelReason   string       `json:"cancel_reason"`
	PaymentMethod  string       `json:"payment_method"`
	PaymentStatus  string       `json:"payment_status"`
	TransactionID  string       `json:"transaction_id"`
	ExpiresAt      *time.Time   `json:"expires_at"`
	CreatedAt      time.Time    `json:"created_at"`
	Items          []OrderItem  `json:"items"`
	Events         []OrderEvent `json:"events"`
	DueAt          *time.Time   `json:"due_at"`
	DeliveryCode   string       `json:"delivery_code"`
	DeliveryCharge string       `json:"delivery_charge"`
	ServiceCharge  string       `json:"service_charge"`
	PlatformFee    string       `json:"platform_fee"`
	Discount       string       `json:"discount"`
	PromoCode      string       `json:"promo_code"`
}