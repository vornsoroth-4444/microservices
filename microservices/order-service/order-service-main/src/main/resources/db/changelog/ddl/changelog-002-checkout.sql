ALTER TABLE orders ADD COLUMN currency varchar(3);
ALTER TABLE orders ADD COLUMN payment_id uuid UNIQUE;
ALTER TABLE order_items ADD COLUMN product_name varchar(255);
ALTER TABLE order_items ADD COLUMN sku varchar(64);
CREATE INDEX checkout_customer ON orders(customer_id) WHERE currency IS NOT NULL;
