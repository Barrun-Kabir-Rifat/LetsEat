-- Allow the new owner role
ALTER TABLE admins DROP CONSTRAINT IF EXISTS admins_role_check;
ALTER TABLE admins ADD CONSTRAINT admins_role_check
    CHECK (role IN ('admin', 'owner', 'customer'));

-- Profile details for every account
ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS full_name   VARCHAR(100) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS phone       VARCHAR(20)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS address     VARCHAR(500) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS avatar      BYTEA,
    ADD COLUMN IF NOT EXISTS avatar_type VARCHAR(20);

-- Which account owns each restaurant
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS owner_id BIGINT REFERENCES admins(id) ON DELETE SET NULL;