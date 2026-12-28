ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_provider VARCHAR(10)
        CHECK (payment_provider IN ('bkash', 'nagad', 'rocket', 'bank'));