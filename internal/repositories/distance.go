package repositories

import (
	"context"
	"errors"
	"math"

	"github.com/jackc/pgx/v5"
)

// Change the distance pricing here.
const (
	IncludedKm = 3  // covered by DeliveryCharge
	PerExtraKm = 15 // taka
)

var ErrLocation = errors.New("choose a valid delivery location on the map")

type queryer interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func ValidPoint(lat, lng *float64) bool {
	return lat != nil && lng != nil && math.Abs(*lat) <= 90 && math.Abs(*lng) <= 180
}

// DeliveryQuote returns the straight-line distance and the delivery charge.
// A restaurant without a location has the basic charge and no distance.
func DeliveryQuote(ctx context.Context, q queryer, restaurantID int64, lat, lng *float64) (*float64, int, error) {
	var rLat, rLng *float64
	err := q.QueryRow(ctx,
		`SELECT latitude, longitude FROM restaurants WHERE id = $1`,
		restaurantID).Scan(&rLat, &rLng)
	if err != nil {
		return nil, 0, err
	}
	if rLat == nil || rLng == nil {
		return nil, DeliveryCharge, nil
	}
	if !ValidPoint(lat, lng) {
		return nil, 0, ErrLocation
	}

	rad := math.Pi / 180
	a := math.Pow(math.Sin((*lat-*rLat)*rad/2), 2) +
		math.Cos(*rLat*rad)*math.Cos(*lat*rad)*math.Pow(math.Sin((*lng-*rLng)*rad/2), 2)
	km := math.Round(12742*math.Asin(math.Sqrt(a))*100) / 100

	charge := DeliveryCharge + int(math.Ceil(math.Max(0, km-IncludedKm)))*PerExtraKm
	return &km, charge, nil
}