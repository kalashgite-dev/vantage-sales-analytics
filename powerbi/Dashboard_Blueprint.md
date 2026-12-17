# Vantage — Power BI Dashboard Blueprint

Copyright (c) 2026 Kalash Gite. All rights reserved.

Use this blueprint to rebuild the web dashboard in Power BI Desktop. The look is "editorial ledger": warm cream canvas, ink borders, coral and cobalt accents, serif headlines, and mono labels.

## Canvas and theme

- Canvas: 16:9, 1280 × 720 px. Page background `#F4EEE2`.
- Import `VantageTheme.json` via **View → Themes → Browse for themes**.
- Title font: Manrope Bold. Kicker and axis labels: DM Mono. Big hero word: Instrument Serif (optional, if installed on your machine).
- Keep 24 px page margins and 12 px gutters. Use rounded rectangles with a 1.5 px ink border.

## Page 1 — Executive Pulse

| Zone | Visual | Fields and measures |
| --- | --- | --- |
| Top bar (y 0–56) | Text boxes + slicers | Title "Executive Pulse"; slicers for `DimDate[year]` and `DimCustomer[region]`. |
| Hero strip (y 60–120) | Card or text | `[Total Revenue]`, `[Revenue YoY %]`, and a dynamic note. |
| KPI row (y 128–236) | Four cards | Net Revenue, Gross Profit, Gross Margin %, Average Order Value. Add `[Total Revenue]` sparkline if you use the new card visual. |
| Main chart (left, y 248–500) | Line and clustered column chart | Axis: `DimDate[month_short]`. Columns: `[Total Revenue]`. Line: `[Revenue LY]`. Small multiples or legend by year. |
| Channel mix (right, y 248–500) | Donut chart | Legend: `FactSales[channel]`. Values: `[Total Revenue]`. Turn on detail labels as percent of total. |
| Region table (left, y 512–704) | Bar chart or table | Axis: `DimCustomer[region]`. Values: `[Total Revenue]`, `[Revenue YoY %]`, `[Gross Margin %]`. |
| Category table (right, y 512–704) | Matrix | Rows: `DimProduct[category]`. Values: `[Total Revenue]`, `[Gross Profit]`, `[Gross Margin %]`. Add data bars on revenue. |

## Page 2 — Customer Behaviour

| Zone | Visual | Fields and measures |
| --- | --- | --- |
| KPI row | Cards | `[Active Customers]`, `[Repeat Customer Rate]`, `[Revenue per Customer]`, `[Average Order Value]`. |
| Value tiers | Clustered bar chart | Use the customer RFM tiers from the web dashboard, or add a `Customer Tier` calculated column in DimCustomer. Values: `[Total Revenue]`, `[Active Customers]`. |
| Segments | Matrix | Rows: `DimCustomer[segment]`. Values: revenue, orders, AOV, margin. |
| Acquisition | Bar chart + table | Axis: `DimCustomer[acquisition_channel]`. Values: `[Active Customers]`, `[Total Revenue]`, `[Repeat Customer Rate]`. |
| Buying rhythm | Matrix heat map | Rows: `DimDate[day_of_week]`. Columns: daypart (create a calculated column on FactSales from `order_hour`). Values: `[Orders]`. Use conditional formatting with a cream-to-cobalt gradient. |
| Top customers | Table | `DimCustomer[customer_name]`, segment, orders, revenue, last order date. Sort by revenue, top 10. |

## Page 3 — Product Performance

| Zone | Visual | Fields and measures |
| --- | --- | --- |
| KPI row | Cards | Products sold, `[Units Sold]`, `[Gross Margin %]`, `[Total Revenue]`. |
| Product map | Scatter chart | X: `[Total Revenue]`. Y: `[Gross Margin %]`. Size: `[Units Sold]`. Legend: `DimProduct[category]`. Details: `DimProduct[product_name]`. |
| Category economics | Clustered bar chart | Axis: `DimProduct[category]`. Values: `[Total Revenue]` and `[Gross Profit]`. Line: `[Gross Margin %]`. |
| Catalogue table | Table | Product, category, units, revenue, profit, margin, `[Revenue Rank by Product]`. Add a Top N filter on the visual. |

## Page 4 — Decision Brief (optional)

Use text boxes to list the seven findings from the web dashboard's Decision Brief. Add one KPI card and one small trend chart so leaders can see the evidence beside each claim.

## Interactions and finishing

- Add `Sync slicers` for year and region across pages 1–3.
- Edit interactions: channel donut should cross-filter the main trend; category matrix should cross-filter the catalogue table.
- Turn off value-axis titles and gridlines on bar charts. Keep light horizontal gridlines on line charts.
- Format currency as `$#,0` and percentages as `0.0%`. Show growth as `+0.0%;-0.0%`.
- Add a footer text box: "© 2026 Kalash Gite. All rights reserved. Synthetic data."

## Save the file

Save the finished report as `Vantage_Sales_Intelligence.pbix`. Do not redistribute it without permission.
