package models

import "time"

type OrderItem struct {
	MenuItemID int64  `json:"menu_item_id"`
	Name       string `json:"name"`
	Price      string `json:"price"`
	Quantity   int    `json:"quantity"`
}

type Order struct {
	ID             int64       `json:"id"`
	Username       string      `json:"username"`
	RestaurantID   int64       `json:"restaurant_id"`
	RestaurantName string      `json:"restaurant_name"`
	Phone          string      `json:"phone"`
	Address        string      `json:"address"`
	Total          string      `json:"total"`
	Status         string      `json:"status"`
	CreatedAt      time.Time   `json:"created_at"`
	Items          []OrderItem `json:"items"`
}