-- Existing accounts become admins
ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'admin'
    CHECK (role IN ('admin', 'customer'));

-- New accounts are customers unless stated otherwise
ALTER TABLE admins
    ALTER COLUMN role SET DEFAULT 'customer';