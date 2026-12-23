CREATE TABLE IF NOT EXISTS orders (
    id            BIGSERIAL PRIMARY KEY,
    account_id    BIGINT NOT NULL REFERENCES admins(id),
    restaurant_id BIGINT NOT NULL REFERENCES restaurants(id),
    phone         VARCHAR(20) NOT NULL,
    address       TEXT NOT NULL,
    total         NUMERIC(12,2) NOT NULL CHECK (total > 0),
    status        VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'preparing', 'delivering', 'delivered', 'cancelled')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Name and price are copied, so old orders don't change when the menu does
CREATE TABLE IF NOT EXISTS order_items (
    id           BIGSERIAL PRIMARY KEY,
    order_id     BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id BIGINT REFERENCES menu_items(id) ON DELETE SET NULL,
    name         TEXT NOT NULL,
    price        NUMERIC(12,2) NOT NULL CHECK (price > 0),
    quantity     INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 50)
);