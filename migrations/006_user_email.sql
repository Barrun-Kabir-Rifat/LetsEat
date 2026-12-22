-- Nullable, because existing admins have no email yet
ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS email VARCHAR(254);

CREATE UNIQUE INDEX IF NOT EXISTS admins_email_unique
    ON admins (LOWER(email));