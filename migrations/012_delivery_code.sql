ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS delivery_code CHAR(4) NOT NULL
        DEFAULT lpad(floor(random() * 10000)::int::text, 4, '0'),
    ADD COLUMN IF NOT EXISTS code_attempts INTEGER NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION set_order_due() RETURNS trigger AS $$
BEGIN
    IF NEW.status <> OLD.status THEN
        NEW.due_at := CASE NEW.status
            WHEN 'preparing' THEN NOW() + INTERVAL '30 minutes'
            WHEN 'delivering' THEN NOW() + INTERVAL '45 minutes'
        END;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS order_due_trigger ON orders;
CREATE TRIGGER order_due_trigger BEFORE UPDATE OF status ON orders
    FOR EACH ROW EXECUTE FUNCTION set_order_due();