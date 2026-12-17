-- Vantage | Sales Intelligence
-- Business questions answered in SQL (SQLite dialect).
-- Copyright (c) 2026 Kalash Gite. All rights reserved.
--
-- The live dashboard also exposes three of these as runnable "SQL Lab"
-- queries inside the Insights view. Parameters below use 2025 as the sample year.

-- 01. Executive scorecard: revenue, profit, margin, orders, and AOV for 2025.
SELECT
    ROUND(SUM(revenue), 2)                                   AS net_revenue,
    ROUND(SUM(profit), 2)                                    AS gross_profit,
    ROUND(100.0 * SUM(profit) / SUM(revenue), 1)             AS gross_margin_pct,
    COUNT(DISTINCT order_id)                                 AS orders,
    ROUND(SUM(revenue) / COUNT(DISTINCT order_id), 2)        AS avg_order_value
FROM v_sales
WHERE order_year = 2025;


-- 02. Year-over-year growth by region.
WITH yearly AS (
    SELECT
        region,
        order_year,
        SUM(revenue) AS revenue,
        SUM(profit)  AS profit
    FROM v_sales
    WHERE order_year IN (2024, 2025)
    GROUP BY region, order_year
)
SELECT
    region,
    ROUND(SUM(CASE WHEN order_year = 2025 THEN revenue END), 2) AS revenue_2025,
    ROUND(SUM(CASE WHEN order_year = 2024 THEN revenue END), 2) AS revenue_2024,
    ROUND(
        100.0 * (
            SUM(CASE WHEN order_year = 2025 THEN revenue END)
            - SUM(CASE WHEN order_year = 2024 THEN revenue END)
        ) / SUM(CASE WHEN order_year = 2024 THEN revenue END),
        1
    ) AS yoy_growth_pct
FROM yearly
GROUP BY region
ORDER BY revenue_2025 DESC;


-- 03. Category economics: which categories earn the most profit per dollar?
SELECT
    category,
    SUM(quantity)                                    AS units_sold,
    ROUND(SUM(revenue), 2)                           AS revenue,
    ROUND(SUM(profit), 2)                            AS gross_profit,
    ROUND(100.0 * SUM(profit) / SUM(revenue), 1)     AS margin_pct
FROM v_sales
WHERE order_year = 2025
GROUP BY category
ORDER BY gross_profit DESC;


-- 04. Top 10 products by gross profit, with revenue rank.
SELECT
    RANK() OVER (ORDER BY SUM(profit) DESC) AS profit_rank,
    product_name,
    category,
    SUM(quantity)                           AS units_sold,
    ROUND(SUM(revenue), 2)                  AS revenue,
    ROUND(SUM(profit), 2)                   AS gross_profit,
    ROUND(100.0 * SUM(profit) / SUM(revenue), 1) AS margin_pct
FROM v_sales
WHERE order_year = 2025
GROUP BY product_id, product_name, category
ORDER BY gross_profit DESC
LIMIT 10;


-- 05. Customer value: rank customers by annual revenue with a window function.
WITH customer_value AS (
    SELECT
        customer_id,
        customer_name,
        segment,
        region,
        COUNT(DISTINCT order_id) AS orders,
        ROUND(SUM(revenue), 2)   AS revenue,
        MAX(order_date)          AS last_order
    FROM v_sales
    WHERE order_year = 2025
    GROUP BY customer_id, customer_name, segment, region
),
ranked AS (
    SELECT
        *,
        ROW_NUMBER() OVER (ORDER BY revenue DESC) AS value_rank
    FROM customer_value
)
SELECT value_rank, customer_name, segment, region, orders, revenue, last_order
FROM ranked
WHERE value_rank <= 10
ORDER BY value_rank;


-- 06. Acquisition channel quality: volume, value, and repeat behaviour.
WITH first_orders AS (
    SELECT customer_id, MIN(order_date) AS first_order_date
    FROM v_sales
    GROUP BY customer_id
),
customer_year AS (
    SELECT
        customer_id,
        acquisition_channel,
        COUNT(DISTINCT order_id) AS orders,
        SUM(revenue)             AS revenue
    FROM v_sales
    WHERE order_year = 2025
    GROUP BY customer_id, acquisition_channel
)
SELECT
    cy.acquisition_channel,
    COUNT(*)                                                  AS active_customers,
    SUM(CASE WHEN substr(f.first_order_date, 1, 4) = '2025' THEN 1 ELSE 0 END) AS new_customers,
    ROUND(SUM(cy.revenue), 2)                                 AS revenue,
    ROUND(AVG(cy.revenue), 2)                                 AS revenue_per_customer,
    ROUND(100.0 * AVG(CASE WHEN cy.orders > 1 THEN 1.0 ELSE 0.0 END), 1) AS repeat_rate_pct
FROM customer_year cy
JOIN first_orders f ON f.customer_id = cy.customer_id
GROUP BY cy.acquisition_channel
ORDER BY revenue DESC;


-- 07. Seasonality: monthly revenue and margin for the latest year.
SELECT
    strftime('%m', order_date)                              AS month,
    ROUND(SUM(revenue), 2)                                  AS revenue,
    ROUND(SUM(profit), 2)                                   AS gross_profit,
    ROUND(100.0 * SUM(profit) / SUM(revenue), 1)            AS margin_pct
FROM v_sales
WHERE order_year = 2025
GROUP BY strftime('%m', order_date)
ORDER BY month;


-- 08. RFM snapshot using SQL only (recency, frequency, monetary scores).
WITH snapshot AS (
    SELECT MAX(order_date) AS as_of_date
    FROM v_sales
    WHERE order_year = 2025
),
customer_rfm AS (
    SELECT
        customer_id,
        customer_name,
        CAST(julianday((SELECT as_of_date FROM snapshot)) - julianday(MAX(order_date)) AS INTEGER) AS recency_days,
        COUNT(DISTINCT order_id) AS frequency,
        ROUND(SUM(revenue), 2)   AS monetary
    FROM v_sales
    WHERE order_year = 2025
    GROUP BY customer_id, customer_name
)
SELECT
    customer_name,
    recency_days,
    frequency,
    monetary,
    CASE
        WHEN recency_days <= 45 AND frequency >= 4 AND monetary >= 1500 THEN 'Champion'
        WHEN recency_days <= 90 AND frequency >= 3                  THEN 'Loyal'
        WHEN frequency = 1 AND recency_days <= 90                   THEN 'New'
        WHEN recency_days > 120 AND frequency >= 3                  THEN 'At Risk'
        ELSE 'Developing'
    END AS simple_segment
FROM customer_rfm
ORDER BY monetary DESC
LIMIT 20;
