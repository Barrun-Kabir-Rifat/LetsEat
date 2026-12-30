CREATE TABLE IF NOT EXISTS notifications (
    id         BIGSERIAL PRIMARY KEY,
    account_id BIGINT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    message    TEXT NOT NULL,
    link       VARCHAR(100) NOT NULL,
    is_read    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION notify_order() RETURNS trigger AS $$
DECLARE
    owner BIGINT;
    new_for_owner BOOLEAN := FALSE;
BEGIN
    SELECT owner_id INTO owner FROM restaurants WHERE id = NEW.restaurant_id;

    IF TG_OP = 'INSERT' THEN
        new_for_owner := NEW.payment_method = 'cod';
    ELSE
        IF NEW.payment_status = 'paid' AND OLD.payment_status = 'unpaid'
           AND NEW.payment_method = 'online' THEN
            new_for_owner := TRUE;
            INSERT INTO notifications (account_id, message, link)
            VALUES (NEW.account_id,
                format('Payment complete for order #%s', NEW.id), '/orders');
        END IF;

        IF NEW.status <> OLD.status THEN
            INSERT INTO notifications (account_id, message, link)
            VALUES (NEW.account_id,
                format('Order #%s is now %s. %s %s', NEW.id, NEW.status, NEW.cancel_reason,
                    CASE WHEN NEW.payment_status = 'refunded'
                        THEN '(payment refunded, demo)' ELSE '' END),
                '/orders');

            IF NEW.status = 'cancelled' AND owner IS NOT NULL
               AND (OLD.payment_method = 'cod' OR OLD.payment_status <> 'unpaid') THEN
                INSERT INTO notifications (account_id, message, link)
                VALUES (owner, format('Order #%s was cancelled. %s', NEW.id, NEW.cancel_reason),
                    '/my-restaurants');
            END IF;
        END IF;
    END IF;

    -- restaurants without an owner are handled by the admins
    IF new_for_owner THEN
        INSERT INTO notifications (account_id, message, link)
        SELECT id, format('New order #%s. Accept it within 5 minutes', NEW.id),
            CASE WHEN owner IS NULL THEN '/admin' ELSE '/my-restaurants' END
        FROM admins
        WHERE id = owner OR (owner IS NULL AND role = 'admin');
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS order_notify_trigger ON orders;
CREATE TRIGGER order_notify_trigger AFTER INSERT OR UPDATE OF status, payment_status ON orders
    FOR EACH ROW EXECUTE FUNCTION notify_order();