# Vantage — Data Dictionary

Copyright (c) 2026 Kalash Gite. All rights reserved.

The dataset is a synthetic, reproducible three-year retail and B2B sales history (2023–2025). It uses a star schema: one fact table and three dimension tables.

## FactSales (grain: one order line)

| Column | Type | Description |
| --- | --- | --- |
| `order_line_id` | Text | Primary key. One row per product on an order. |
| `order_id` | Text | Order key. An order can have one to three lines. |
| `order_date` | Date | Order date (YYYY-MM-DD). |
| `order_hour` | Whole number | Hour of order, 6–23. Used for daypart analysis. |
| `channel` | Text | Online, Retail, or Partner. |
| `customer_id` | Text | Foreign key to DimCustomer. |
| `product_id` | Text | Foreign key to DimProduct. |
| `quantity` | Whole number | Units on the line. |
| `unit_price` | Decimal | Selling price per unit before discount. |
| `discount` | Decimal | Discount rate, 0.00–0.25. |
| `unit_cost` | Decimal | Cost per unit at the time of sale. |
| `revenue` | Decimal | `quantity × unit_price × (1 − discount)`, rounded to 2 decimals. |
| `cogs` | Decimal | `quantity × unit_cost`. |
| `profit` | Decimal | `revenue − cogs` (gross profit). |

## DimCustomer (grain: one customer)

| Column | Type | Description |
| --- | --- | --- |
| `customer_id` | Text | Primary key. |
| `customer_name` | Text | Synthetic customer name. |
| `segment` | Text | Consumer, SMB, or Enterprise. |
| `region` | Text | North, South, East, West, or Central. |
| `acquisition_channel` | Text | Organic, Paid, Referral, Email, or Social. |
| `signup_date` | Date | Date the customer joined. |

## DimProduct (grain: one product)

| Column | Type | Description |
| --- | --- | --- |
| `product_id` | Text | Primary key. |
| `product_name` | Text | Product name. |
| `category` | Text | Audio, Wearables, Smart Home, Computing, Gaming, or Accessories. |
| `unit_price` | Decimal | 2024 list price. FactSales stores the actual selling price by year. |
| `unit_cost` | Decimal | 2024 unit cost. FactSales stores the actual cost by year. |
| `launch_date` | Date | Product launch date. |

## DimDate (grain: one calendar day)

| Column | Type | Description |
| --- | --- | --- |
| `date` | Date | Calendar date, 2023-01-01 to 2025-12-31. |
| `year` | Whole number | Calendar year. |
| `quarter` | Text | Q1–Q4. |
| `month` | Whole number | Month number (1–12). |
| `month_name` | Text | Full month name. |
| `month_short` | Text | Three-letter month label. |
| `day` | Whole number | Day of month. |
| `day_of_week` | Text | Monday–Sunday. |
| `day_of_week_num` | Whole number | 1 = Monday, 7 = Sunday. |
| `is_weekend` | Whole number | 1 for Saturday or Sunday, else 0. |

## Model relationships

| From (many side) | To (one side) | Cardinality | Cross-filter |
| --- | --- | --- | --- |
| `FactSales[customer_id]` | `DimCustomer[customer_id]` | Many-to-one | Single |
| `FactSales[product_id]` | `DimProduct[product_id]` | Many-to-one | Single |
| `FactSales[order_date]` | `DimDate[date]` | Many-to-one | Single |

Mark `DimDate` as the date table using the `date` column. Hide the three foreign-key columns in FactSales from the report view.

## Row count reference

| Table | Rows |
| --- | --- |
| FactSales | One row per order line (about 15,800) |
| DimCustomer | 1,200 |
| DimProduct | 42 |
| DimDate | 1,096 |

Row counts can change if you rebuild the data with a different seed in `scripts/generate_data.py`.
