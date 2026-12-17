# Vantage — Power BI Pack

Copyright (c) 2026 Kalash Gite. All rights reserved.

This folder turns the live web dashboard into a Power BI Desktop project. It includes a star-schema dataset, a custom theme, 18 production-style DAX measures, a date-table script, a data dictionary, and a page-by-page blueprint.

> **Note:** A `.pbix` file is not shipped because Power BI Desktop is a Windows-only authoring tool. Build the report with the files below in about 20 minutes and save it as `Vantage_Sales_Intelligence.pbix`.

## What is inside

| File | Purpose |
| --- | --- |
| `data/FactSales.csv` | Fact table at order-line grain with revenue, COGS, and profit. |
| `data/DimCustomer.csv` | Customer segment, region, acquisition channel, and signup date. |
| `data/DimProduct.csv` | Product name, category, list price, cost, and launch date. |
| `data/DimDate.csv` | Calendar table for 2023-01-01 to 2025-12-31. |
| `VantageTheme.json` | Importable Power BI theme: warm paper, ink borders, coral/cobalt palette. |
| `DAX_Measures.dax` | 18 measures for revenue, profit, margin, growth, customers, and targets. |
| `PowerQuery_DateTable.m` | Optional M script if you prefer a dynamic date table. |
| `Dashboard_Blueprint.md` | Visual layout and field mapping for all three report pages. |
| `Data_Dictionary.md` | Column definitions, relationships, and grain. |

A single ZIP with everything is available in the web app under **Power BI Pack → Download full pack**.

## Build steps

1. Open Power BI Desktop and create a blank report.
2. **View → Themes → Browse for themes** and import `VantageTheme.json`.
3. **Get data → Text/CSV** and load the four files from `data/`. In Power Query, confirm `order_date`, `signup_date`, `launch_date`, and `date` are typed as Date. Set `year`, `month`, `day`, and `order_hour` to Whole Number, and money columns to Decimal Number. Close and apply.
4. In Model view, create these relationships (single direction, many-to-one):
   - `FactSales[customer_id]` → `DimCustomer[customer_id]`
   - `FactSales[product_id]` → `DimProduct[product_id]`
   - `FactSales[order_date]` → `DimDate[date]`
5. Select `DimDate`, then **Table tools → Mark as date table** and choose `date`. Hide all `FactSales` foreign keys from Report view.
6. **Home → Enter data**, create a one-column table named `_Measures` using `Enter data` with a placeholder column, then delete the placeholder column in Power Query. Create each measure from `DAX_Measures.dax` in this table (Model view → New measure).
7. Build the pages using `Dashboard_Blueprint.md`. Keep the year and region slicers synced across pages 1–3.
8. Add the footer "© 2026 Kalash Gite. All rights reserved. Synthetic data." and save as `Vantage_Sales_Intelligence.pbix`.

## Relationship diagram

```
              DimDate
             (date 1)
                 │
                 │ *
           ┌─────┴─────┐
           │ FactSales │
           └─────┬─────┘
          *      │      *
     ┌───────────┴───────────┐
     │                       │
DimCustomer                 DimProduct
(customer_id 1)             (product_id 1)
```

## Quick checks after loading

- Set a card to `[Total Revenue]` for FY 2025. It should be close to **$2.95M** (exact value depends on the generated seed).
- Set a card to `[Gross Margin %]`. It should land near **30.2%**.
- Set a card to `[Revenue YoY %]` with the year slicer on 2025. It should show about **+28%**.
- If you get blanks, check that `DimDate` is marked as the date table and the relationship uses `order_date` → `date`.

## Rebuilding the data

From the project root:

```bash
python scripts/generate_data.py
```

This rebuilds the SQLite database, the raw CSVs, `powerbi/data/*.csv`, and the ZIP download.
