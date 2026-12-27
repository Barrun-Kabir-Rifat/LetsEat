ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS cancel_reason  VARCHAR(300) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS expires_at     TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(10) NOT NULL DEFAULT 'cod'
        CHECK (payment_method IN ('cod', 'online')),
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(10) NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
    ADD COLUMN IF NOT EXISTS transaction_id VARCHAR(40),
    ADD COLUMN IF NOT EXISTS paid_at        TIMESTAMPTZ;

-- Only new orders get the 5 minute limit
ALTER TABLE orders
    ALTER COLUMN expires_at SET DEFAULT NOW() + INTERVAL '5 minutes';

CREATE TABLE IF NOT EXISTS order_events (
    id         BIGSERIAL PRIMARY KEY,
    order_id   BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status     VARCHAR(20) NOT NULL,
    note       VARCHAR(300) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- History for existing orders
INSERT INTO order_events (order_id, status, created_at)
SELECT id, 'pending', created_at FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id);

UPDATE orders SET payment_status = 'paid', paid_at = created_at
WHERE status = 'delivered' AND payment_status = 'unpaid';

-- Cash is paid on delivery; a cancelled paid order is refunded
CREATE OR REPLACE FUNCTION order_payment_rules() RETURNS trigger AS $$
BEGIN
    IF NEW.status = 'delivered' AND NEW.payment_method = 'cod' THEN
        NEW.payment_status := 'paid';
        NEW.paid_at := NOW();
    ELSIF NEW.status = 'cancelled' AND NEW.payment_status = 'paid' THEN
        NEW.payment_status := 'refunded';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Record every status change for the timeline
CREATE OR REPLACE FUNCTION log_order_status() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' OR NEW.status <> OLD.status THEN
        INSERT INTO order_events (order_id, status, note)
        VALUES (NEW.id, NEW.status, NEW.cancel_reason);
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS order_payment_trigger ON orders;
CREATE TRIGGER order_payment_trigger BEFORE UPDATE OF status ON orders
    FOR EACH ROW EXECUTE FUNCTION order_payment_rules();

DROP TRIGGER IF EXISTS order_log_trigger ON orders;
CREATE TRIGGER order_log_trigger AFTER INSERT OR UPDATE OF status ON orders
    FOR EACH ROW EXECUTE FUNCTION log_order_status();