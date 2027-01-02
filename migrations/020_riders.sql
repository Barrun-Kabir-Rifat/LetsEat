ALTER TABLE admins DROP CONSTRAINT IF EXISTS admins_role_check;
ALTER TABLE admins ADD CONSTRAINT admins_role_check
    CHECK (role IN ('admin', 'owner', 'customer', 'rider'));

ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS rider_of BIGINT REFERENCES restaurants(id) ON DELETE SET NULL;
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS rider_id BIGINT REFERENCES admins(id) ON DELETE SET NULL;