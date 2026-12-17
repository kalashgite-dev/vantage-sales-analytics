-- Vantage | Sales Intelligence
-- Star schema for the analytics database.
-- Copyright (c) 2026 Kalash Gite. All rights reserved.

PRAGMA foreign_keys = ON;

DROP VIEW IF EXISTS v_sales;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS customers;

CREATE TABLE customers (
    customer_id           TEXT PRIMARY KEY,
    first_name            TEXT NOT NULL,
    last_name             TEXT NOT NULL,
    segment               TEXT NOT NULL CHECK (segment IN ('Consumer', 'SMB', 'Enterprise')),
    region                TEXT NOT NULL CHECK (region IN ('North', 'South', 'East', 'West', 'Central')),
    acquisition_channel   TEXT NOT NULL CHECK (acquisition_channel IN ('Organic', 'Paid', 'Referral', 'Email', 'Social')),
    signup_date           TEXT NOT NULL
);

CREATE TABLE products (
    product_id    TEXT PRIMARY KEY,
    product_name  TEXT NOT NULL,
    category      TEXT NOT NULL CHECK (category IN ('Audio', 'Wearables', 'Smart Home', 'Computing', 'Gaming', 'Accessories')),
    unit_price    REAL NOT NULL CHECK (unit_price > 0),
    unit_cost     REAL NOT NULL CHECK (unit_cost > 0),
    launch_date   TEXT NOT NULL
);

CREATE TABLE orders (
    order_id     TEXT PRIMARY KEY,
    customer_id  TEXT NOT NULL REFERENCES customers(customer_id),
    order_date   TEXT NOT NULL,
    order_hour   INTEGER NOT NULL CHECK (order_hour BETWEEN 0 AND 23),
    channel      TEXT NOT NULL CHECK (channel IN ('Online', 'Retail', 'Partner'))
);

CREATE TABLE order_items (
    order_line_id  TEXT PRIMARY KEY,
    order_id       TEXT NOT NULL REFERENCES orders(order_id),
    product_id     TEXT NOT NULL REFERENCES products(product_id),
    quantity       INTEGER NOT NULL CHECK (quantity > 0),
    unit_price     REAL NOT NULL CHECK (unit_price > 0),
    discount       REAL NOT NULL CHECK (discount BETWEEN 0 AND 1),
    unit_cost      REAL NOT NULL CHECK (unit_cost > 0)
);

CREATE INDEX idx_orders_date ON orders(order_date);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_items_order ON order_items(order_id);
CREATE INDEX idx_items_product ON order_items(product_id);

-- One row per order line, with revenue and profit already calculated.
-- The dashboards and the Power BI fact table both read from this shape.
CREATE VIEW v_sales AS
SELECT
    oi.order_line_id,
    o.order_id,
    o.order_date,
    CAST(strftime('%Y', o.order_date) AS INTEGER) AS order_year,
    CAST(strftime('%m', o.order_date) AS INTEGER) AS order_month,
    o.order_hour,
    o.channel,
    c.customer_id,
    c.first_name || ' ' || c.last_name AS customer_name,
    c.segment,
    c.region,
    c.acquisition_channel,
    c.signup_date,
    p.product_id,
    p.product_name,
    p.category,
    oi.quantity,
    oi.unit_price,
    oi.discount,
    oi.unit_cost,
    ROUND(oi.quantity * oi.unit_price * (1 - oi.discount), 2) AS revenue,
    ROUND(oi.quantity * oi.unit_cost, 2) AS cogs,
    ROUND(oi.quantity * oi.unit_price * (1 - oi.discount) - oi.quantity * oi.unit_cost, 2) AS profit
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
JOIN customers c ON c.customer_id = o.customer_id
JOIN products p ON p.product_id = oi.product_id;
