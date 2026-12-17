# Vantage — Business Sales Analytics Dashboard

**A full-stack sales intelligence project by Kalash Gite.**
Python · SQL · Pandas · Power BI · SQLite

Vantage turns three years of sales data into a clear executive story. It shows what the business earned, where the margin comes from, who keeps coming back, and which products deserve the next dollar. The dashboard runs in the browser on a Flask + SQLite + Pandas stack, and ships with a Power BI pack for rebuilding the same story in Power BI Desktop.

> **Copyright notice:** © 2026 Kalash Gite. All rights reserved. This project, including its code, design, data model, synthetic dataset, SQL, Power BI assets, and documentation, is the exclusive property of Kalash Gite. See [LICENSE](LICENSE).

---

## The theme: Editorial Ledger

This project uses an original theme called **Editorial Ledger**. It is not a reused dashboard template.

- Warm cream paper (`#F3EEE3`) with a soft dot grid and coral glow
- Ink borders, offset flat shadows, and rounded bento cards
- Coral (`#FF4D24`), cobalt (`#2A4CFF`), lime (`#C9EF43`), and lilac accents
- Serif italic headline words, bold Manrope figures, and DM Mono labels
- Local font files, so the design works without a font CDN

---

## Screenshots

### Overview
![Vantage overview](docs/screenshots/overview.png)

### Customer Behaviour
![Vantage customer behaviour](docs/screenshots/customers.png)

### Product Performance
![Vantage product performance](docs/screenshots/products.png)

### Decision Brief and SQL Lab
![Vantage decision brief and SQL Lab](docs/screenshots/insights.png)

### Power BI Pack
![Vantage Power BI pack](docs/screenshots/powerbi.png)

---

## What you can explore

### 01 · Overview
- Four headline KPIs with sparklines and year-over-year change: net revenue, gross profit, gross margin, and average order value
- Monthly and quarterly revenue trend with a dashed prior-year comparison and crosshair tooltips
- Channel mix donut with revenue share, orders, and average-order context
- Regional footprint table with revenue share, orders, profit, and YoY growth
- Category economics: revenue share, gross profit, and margin side by side
- Top eight products by net revenue
- Three live "what stands out" signals pulled from the decision engine

### 02 · Customers
- Active customers, repeat purchase rate, revenue per customer, and new-customer revenue share
- **RFM value ladder** built in Pandas: Champions, Loyal, New, Potential, At Risk, and Hibernating tiers scored by recency, frequency, and monetary value
- Segment economics for Consumer, SMB, and Enterprise: revenue, orders, AOV, and margin
- Acquisition quality by channel: active customers, new customers, revenue per customer, and repeat rate
- Buying-rhythm heatmap across weekday and daypart
- Top six accounts with share of revenue

### 03 · Products
- Catalogue KPIs: products with sales, units sold, average selling price, and blended gross margin
- Bubble map of net revenue against gross margin, with bubble size showing units sold. The revenue axis uses a log scale so small and large products are both readable.
- Quadrant labels (Stars, Niche, Volume, Review) around median revenue and median margin
- Category economics with margin and YoY growth
- Searchable, sortable 42-product catalogue. Click a category chip, or a bubble legend item, to spotlight it in both the map and the table.

### 04 · Decision Brief and SQL Lab
- Seven findings written from the live filtered data, each with a number and a suggested next move
- Three runnable SQL queries with highlighted code, live result tables, and copy buttons:
  1. Monthly momentum (`GROUP BY`, aggregates, conditional filters)
  2. Profit leaders (`JOIN`-style view, `GROUP BY`, `ORDER BY`, `LIMIT`)
  3. Customer value leaders (CTE + `ROW_NUMBER()` window function)

### 05 · Power BI Pack
- Pack manifest with individual downloads and a full ZIP
- Stylised blueprint of the Executive Pulse report page
- Eight-colour theme palette pulled from the theme JSON
- Six-step build path from CSV to `.pbix`
- Full display of all 18 DAX measures with copy buttons
- Downloads grouped into Guide, Design, Model, and Data

### Global controls
- **Year** selector: FY 2025 or FY 2024, each compared with its prior year
- **Region** selector: All regions, North, South, East, West, or Central
- **Export CSV** downloads the filtered sales rows from the live API
- State is cached per view and filter combination, so switching tabs is instant

---

## Skills mapped to the project

| Skill | Where it shows up |
| --- | --- |
| **Python** | Flask app, deterministic data generator, analytics module, export endpoints |
| **SQL** | Star-schema DDL and view in `sql/schema.sql`, eight business queries in `sql/queries.sql`, parameterised filters in `analytics.py`, runnable SQL Lab |
| **Pandas** | Monthly and quarterly trends, KPIs, RFM quintile scoring, heatmap matrix, customer and product aggregations, automated insights |
| **Power BI** | Star-schema CSVs, custom theme JSON, 18 DAX measures, Power Query date-table script, data dictionary, page blueprint |
| **Data visualisation** | Hand-built responsive SVG charts: area trend, donut, sparklines, bubble scatter, heatmap, tables, and wireframe |
| **Business understanding** | Margin-first framing, channel and segment economics, concentration checks, win-back risk, seasonality read, plain-English recommendations |

---

## Key findings in the demo data (FY 2025, all regions)

| Metric | Value |
| --- | --- |
| Net revenue | **$2,951,442** |
| Revenue growth vs FY 2024 | **+28.0%** |
| Gross profit | **$890,889** |
| Gross margin | **30.2%** (+0.7 pts YoY) |
| Orders | **4,050** |
| Units sold | **12,639** |
| Average order value | **$729** |
| Active customers | **1,041** |
| Repeat purchase rate | **80.4%** |
| Top product | **Nova 16 Creator** — $545,448 from 361 units (18.5% of revenue) |
| Highest-margin category | **Accessories** — 58.1% |
| Largest category | **Computing** — 59.6% of revenue at 20.9% margin |
| Champions | 17.1% of active customers, 41.9% of revenue |
| At-risk tier | 156 customers, 16.4% of revenue |
| Seasonal peak | November–December = 30.5% of annual revenue |

The dataset is synthetic, seeded with `20251217`, and fully reproducible. The generator models latent customer loyalty, segment-specific product preferences, channel discounts, weekday and hour patterns, and November–December seasonality.

---

## Quick start

```bash
# 1. Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Build the dataset, SQLite database, Power BI CSVs, and ZIP pack
python scripts/generate_data.py

# 4. Start the dashboard
python app.py
```

Open **http://127.0.0.1:3001**.

Requirements: Python 3.11+ (tested on 3.12), with Flask 3.1, Pandas 2.3, and NumPy 2.5. No Node build step is required.

To rebuild the data at any time, run step 3 again. `data/vantage.db`, `data/raw/*.csv`, `powerbi/data/*.csv`, and `static/downloads/vantage-powerbi-pack.zip` are regenerated deterministically.

---

## Project structure

```text
.
├── app.py                         # Flask routes, validation, downloads, DAX parser
├── analytics.py                   # SQL filters + Pandas analytics + insights + SQL Lab
├── requirements.txt
├── LICENSE                        # All rights reserved, Kalash Gite
├── README.md
├── data/
│   ├── vantage.db                 # SQLite database (generated)
│   └── raw/                       # Flat CSV exports (generated)
├── scripts/
│   └── generate_data.py           # Reproducible synthetic data pipeline
├── sql/
│   ├── schema.sql                 # Star schema, indexes, and v_sales view
│   └── queries.sql                # Eight recruiter-friendly business queries
├── powerbi/
│   ├── README.md                  # Build guide and model checks
│   ├── DAX_Measures.dax           # 18 paste-ready measures
│   ├── VantageTheme.json          # Importable custom theme
│   ├── Dashboard_Blueprint.md     # Page-by-page visual and field map
│   ├── Data_Dictionary.md         # Grain, columns, relationships
│   ├── PowerQuery_DateTable.m     # Optional date-table script
│   └── data/                      # FactSales, DimCustomer, DimProduct, DimDate
├── static/
│   ├── css/styles.css             # Editorial Ledger theme
│   ├── js/app.js                  # Views, SVG charts, router, interactions
│   ├── fonts/                     # Local Manrope, Instrument Serif, DM Mono
│   ├── favicon.svg
│   └── downloads/                 # Full Power BI ZIP pack
├── templates/
│   └── index.html                 # App shell and copyright footer
└── docs/screenshots/              # Screenshots used in this README
```

---

## Data model

The SQLite database is a small star schema.

```text
customers (1) ─────< orders (1) ─────< order_items >───── (1) products
```

- `customers`: 1,200 rows. Segment, region, acquisition channel, signup date.
- `products`: 42 rows across six categories. List price, unit cost, launch date.
- `orders`: 9,550 rows from FY 2023 to FY 2025. Date, hour, channel.
- `order_items`: 15,773 rows. Quantity, selling price, discount, unit cost.
- `v_sales`: one row per order line with `revenue`, `cogs`, and `profit` already calculated. Both the dashboard and Power BI fact table use this shape.

### Example query

```sql
-- Top five products by gross profit in FY 2025
SELECT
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
LIMIT 5;
```

More queries, including a CTE with `ROW_NUMBER()` and a SQL-only RFM snapshot, are in `sql/queries.sql`.

---

## Power BI pack

A `.pbix` file is not shipped because Power BI Desktop is a Windows-only authoring tool. The pack gives you the complete build path instead.

| File | Purpose |
| --- | --- |
| `VantageTheme.json` | Importable theme with the Editorial Ledger palette and visual defaults |
| `DAX_Measures.dax` | 18 measures for revenue, profit, margin, growth, customers, and targets |
| `data/FactSales.csv`, `DimCustomer.csv`, `DimProduct.csv`, `DimDate.csv` | Star schema ready to load |
| `Dashboard_Blueprint.md` | Visual layout and field map for three report pages |
| `Data_Dictionary.md` | Grain, columns, and relationship rules |
| `PowerQuery_DateTable.m` | Optional M script for a dynamic date table |

Download the full pack from the **Power BI Pack** view, or build the report in about 20 minutes with `powerbi/README.md`. Save the finished report as `Vantage_Sales_Intelligence.pbix`.

---

## API reference

All API routes return JSON, except CSV and ZIP downloads. Filter parameters are validated before they reach SQL.

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Health check with row counts |
| `GET /api/meta` | Filter options and dataset metadata |
| `GET /api/overview?year=2025&region=All` | KPIs, trend, channels, regions, categories, top products, signals |
| `GET /api/customers?year=2025&region=All` | Customer KPIs, RFM tiers, segments, acquisition, heatmap, top accounts |
| `GET /api/products?year=2025&region=All` | Product KPIs, scatter data, categories, full catalogue |
| `GET /api/insights?year=2025&region=All` | Seven findings and three runnable SQL Lab queries |
| `GET /api/powerbi` | Pack manifest, theme palette, parsed DAX measures |
| `GET /api/export/sales.csv?year=2025&region=All` | Filtered sales export |
| `GET /downloads/vantage-powerbi-pack.zip` | Full Power BI pack |
| `GET /downloads/powerbi/<key>` | Individual pack file |

`year` accepts 2025, 2024, or 2023. `region` accepts All, North, South, East, West, or Central.

---

## Portfolio notes

### Resume bullets

- **Vantage | Sales Intelligence (Python, SQL, Pandas, Power BI):** Built an end-to-end sales analytics dashboard on a 15,700-row star schema, with parameterised SQL queries, RFM customer segmentation, and automated plain-English findings.
- Designed responsive SVG visualisations for revenue trends, channel mix, regional performance, category economics, and product margin; added a bubble map and a weekday-by-daypart heatmap to expose concentration and buying behaviour.
- Delivered a Power BI handoff pack with a custom theme, 18 DAX measures, a date table, data dictionary, and a three-page report blueprint; documented workflows and results in a recruiter-ready case study.

### Interview talking points

- **Why margin matters:** Computing brings in 59.6% of revenue at a 20.9% margin, while Accessories earns 58.1% margin on 3.3% of revenue. The dashboard keeps revenue and profit side by side so growth never hides a mix problem.
- **Why RFM in Pandas:** The tiers are scored fresh for every year and region filter. No tier counts are hard-coded.
- **Why the log scale:** Product revenue is heavily skewed. A log x-axis keeps small accessories and flagship laptops readable on the same map.
- **Why SQL Lab:** Recruiters and hiring managers can inspect the exact queries that produce the monthly, product, and customer results.

---

## License

Copyright © 2026 **Kalash Gite**. All rights reserved.

No part of this project may be copied, reproduced, modified, distributed, published, or used without prior written permission. See [LICENSE](LICENSE) for the full notice.
