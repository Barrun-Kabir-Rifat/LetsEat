CREATE TABLE IF NOT EXISTS promos (
    id            BIGSERIAL PRIMARY KEY,
    code          VARCHAR(20) NOT NULL UNIQUE,
    percent       INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 100),
    max_discount  NUMERIC(10,2) NOT NULL CHECK (max_discount > 0),
    min_food      NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (min_food >= 0),
    restaurant_id BIGINT REFERENCES restaurants(id) ON DELETE CASCADE,
    ends_on       DATE NOT NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS promo_code VARCHAR(20) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS discount   NUMERIC(10,2) NOT NULL DEFAULT 0;