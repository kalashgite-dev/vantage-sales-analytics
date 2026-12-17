"""
Vantage | Sales Intelligence — synthetic data builder
Copyright (c) 2026 Kalash Gite. All rights reserved.

Builds a reproducible, realistic three-year sales dataset and loads it into
SQLite. It also writes the CSV files used by the Power BI pack.

Usage:
    python scripts/generate_data.py
"""

from __future__ import annotations

import calendar
import sqlite3
import zipfile
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "vantage.db"
RAW_DIR = ROOT / "data" / "raw"
POWERBI_DIR = ROOT / "powerbi"
POWERBI_DATA_DIR = POWERBI_DIR / "data"
DOWNLOAD_DIR = ROOT / "static" / "downloads"
PACK_ZIP = DOWNLOAD_DIR / "vantage-powerbi-pack.zip"

SEED = 20251217
FIRST_ORDER_YEAR = 2023
LAST_ORDER_YEAR = 2025

REGIONS = ["North", "South", "East", "West", "Central"]
REGION_WEIGHTS = [0.22, 0.21, 0.19, 0.25, 0.13]
SEGMENTS = ["Consumer", "SMB", "Enterprise"]
SEGMENT_WEIGHTS = [0.62, 0.26, 0.12]
ACQ_CHANNELS = ["Organic", "Paid", "Referral", "Email", "Social"]
ACQ_WEIGHTS = [0.32, 0.27, 0.16, 0.14, 0.11]
ORDER_CHANNELS = ["Online", "Retail", "Partner"]
CHANNEL_WEIGHTS_BY_SEGMENT = {
    "Consumer": [0.64, 0.30, 0.06],
    "SMB": [0.55, 0.27, 0.18],
    "Enterprise": [0.42, 0.18, 0.40],
}

CATEGORIES = ["Audio", "Wearables", "Smart Home", "Computing", "Gaming", "Accessories"]

# name, category, list price, unit cost, launch year
CATALOG = [
    ("Pulse ANC Headphones", "Audio", 329.00, 164.50, 2022),
    ("Echo Mini Speaker", "Audio", 59.00, 25.40, 2022),
    ("Echo Max Speaker", "Audio", 189.00, 87.00, 2023),
    ("Drift Wireless Earbuds", "Audio", 129.00, 58.00, 2023),
    ("Studio One Headphones", "Audio", 249.00, 122.00, 2022),
    ("Wave Soundbar", "Audio", 279.00, 139.50, 2024),
    ("Loop Clip Earbuds", "Audio", 79.00, 34.00, 2024),
    ("Orbit Smartwatch S2", "Wearables", 249.00, 124.50, 2022),
    ("Orbit Kids Band", "Wearables", 79.00, 34.00, 2023),
    ("Stride Fitness Band", "Wearables", 99.00, 46.00, 2022),
    ("Halo Sleep Ring", "Wearables", 299.00, 158.00, 2024),
    ("Trek GPS Watch", "Wearables", 349.00, 181.00, 2023),
    ("Vibe Smart Ring", "Wearables", 199.00, 97.00, 2024),
    ("Tempo Sport Watch", "Wearables", 179.00, 88.00, 2023),
    ("Lumen Smart Bulb", "Smart Home", 39.00, 17.00, 2022),
    ("Hearth Smart Plug", "Smart Home", 29.00, 11.00, 2022),
    ("Aura Security Cam", "Smart Home", 119.00, 58.00, 2023),
    ("Nook Video Doorbell", "Smart Home", 149.00, 78.00, 2023),
    ("Breeze Smart Thermostat", "Smart Home", 199.00, 104.00, 2022),
    ("Glow Light Strip", "Smart Home", 49.00, 21.00, 2024),
    ("Sentry Door Lock", "Smart Home", 229.00, 126.00, 2024),
    ("Nova 14 Laptop", "Computing", 1199.00, 828.00, 2022),
    ("Nova 16 Creator", "Computing", 1699.00, 1207.00, 2023),
    ("Slate Pro Tablet", "Computing", 649.00, 428.00, 2022),
    ("Slate Air Tablet", "Computing", 449.00, 288.00, 2024),
    ("Core Mini PC", "Computing", 799.00, 544.00, 2023),
    ("Clarity 27 Monitor", "Computing", 379.00, 247.00, 2022),
    ("Type 75 Keyboard", "Computing", 129.00, 74.00, 2023),
    ("Arc Mechanical Keyboard", "Gaming", 149.00, 76.00, 2022),
    ("Glide Gaming Mouse", "Gaming", 89.00, 42.00, 2022),
    ("Apex Controller", "Gaming", 69.00, 33.00, 2022),
    ("Apex Pro Controller", "Gaming", 129.00, 66.00, 2023),
    ("Pulse Gaming Headset", "Gaming", 119.00, 57.00, 2022),
    ("Frame Handheld Console", "Gaming", 399.00, 267.00, 2024),
    ("Flux Racing Wheel", "Gaming", 299.00, 182.00, 2023),
    ("Volt 65W Charger", "Accessories", 49.00, 18.00, 2022),
    ("Snap Phone Stand", "Accessories", 29.00, 9.00, 2023),
    ("Weave USB-C Cable", "Accessories", 19.00, 5.50, 2022),
    ("Carry Laptop Sleeve", "Accessories", 39.00, 15.00, 2022),
    ("Peak Power Bank", "Accessories", 69.00, 28.00, 2023),
    ("Roam Travel Adapter", "Accessories", 35.00, 13.00, 2024),
    ("Shield Screen Kit", "Accessories", 25.00, 8.00, 2024),
]

CATEGORY_WEIGHTS_BY_SEGMENT = {
    "Consumer": {"Audio": 0.26, "Wearables": 0.22, "Smart Home": 0.15, "Computing": 0.07, "Gaming": 0.12, "Accessories": 0.18},
    "SMB": {"Audio": 0.14, "Wearables": 0.08, "Smart Home": 0.20, "Computing": 0.26, "Gaming": 0.08, "Accessories": 0.24},
    "Enterprise": {"Audio": 0.12, "Wearables": 0.05, "Smart Home": 0.20, "Computing": 0.38, "Gaming": 0.04, "Accessories": 0.21},
}

# Orders per calendar year: steady, believable growth.
ORDERS_BY_YEAR = {2023: 2350, 2024: 3150, 2025: 4050}
MONTH_WEIGHTS = np.array([0.060, 0.060, 0.075, 0.070, 0.075, 0.070, 0.070, 0.070, 0.085, 0.095, 0.130, 0.140])
PRICE_FACTOR = {2023: 0.97, 2024: 1.00, 2025: 1.03}

WEEKDAY_MULTIPLIER = {
    "Consumer": [0.85, 0.85, 0.90, 0.95, 1.05, 1.25, 1.15],
    "SMB": [1.05, 1.10, 1.10, 1.10, 1.05, 0.75, 0.80],
    "Enterprise": [1.10, 1.15, 1.15, 1.15, 1.05, 0.55, 0.60],
}
HOUR_RANGE = list(range(6, 24))
HOUR_WEIGHTS = {
    "Consumer": [0.2, 0.3, 0.5, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.5, 1.7, 1.9, 2.0, 2.1, 1.8, 1.2, 0.7],
    "SMB": [0.4, 0.7, 1.2, 1.6, 1.7, 1.6, 1.4, 1.3, 1.2, 1.1, 1.0, 0.9, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2],
    "Enterprise": [0.2, 0.5, 1.5, 2.2, 2.3, 2.2, 2.0, 1.6, 1.4, 1.2, 1.0, 0.8, 0.6, 0.5, 0.4, 0.3, 0.15, 0.08],
}
QUANTITY_CHOICES = {
    "Consumer": ([1, 2, 3], [0.78, 0.19, 0.03]),
    "SMB": ([1, 2, 3, 4, 5], [0.50, 0.27, 0.14, 0.06, 0.03]),
    "Enterprise": ([2, 3, 4, 5, 6, 8], [0.24, 0.24, 0.20, 0.15, 0.10, 0.07]),
}
LINE_COUNT_CHOICES = {
    "Consumer": ([1, 2, 3], [0.60, 0.35, 0.05]),
    "SMB": ([1, 2, 3], [0.35, 0.40, 0.25]),
    "Enterprise": ([1, 2, 3], [0.20, 0.45, 0.35]),
}
BASE_DISCOUNT = {"Consumer": 0.02, "SMB": 0.06, "Enterprise": 0.10}
CHANNEL_DISCOUNT = {"Online": 0.02, "Retail": 0.03, "Partner": 0.00}
SEASONAL_PROMO = {7: 0.02, 10: 0.02, 11: 0.05, 12: 0.04}


def weighted_choice(rng, options, weights):
    probs = np.asarray(weights, dtype=float)
    return options[int(rng.choice(len(options), p=probs / probs.sum()))]


def build_customers(rng):
    first_names = [
        "Aarav", "Aditi", "Aisha", "Ananya", "Arjun", "Bhavna", "Chloe", "Daniel", "Devika", "Dhruv",
        "Elena", "Farhan", "Grace", "Hannah", "Ishaan", "Isha", "Jacob", "Jiya", "Kabir", "Kavya",
        "Liam", "Lucas", "Meera", "Maya", "Nathan", "Nisha", "Noah", "Olivia", "Omar", "Pooja",
        "Priya", "Rahul", "Riya", "Rohan", "Saanvi", "Sara", "Siddharth", "Sofia", "Tanvi", "Varun",
    ]
    last_names = [
        "Agarwal", "Bansal", "Bhat", "Chandra", "Chatterjee", "Chen", "Desai", "Deshmukh", "Dutta", "Fernandes",
        "Gandhi", "Ghosh", "Gupta", "Hegde", "Iyer", "Jain", "Joshi", "Kapoor", "Khan", "Kulkarni",
        "Kumar", "Malhotra", "Mehta", "Menon", "Mishra", "Nair", "Patel", "Patil", "Pillai", "Rao",
        "Reddy", "Saini", "Sarin", "Sen", "Shah", "Sharma", "Shetty", "Singh", "Verma", "Wilson",
    ]
    pairs = [(f, l) for f in first_names for l in last_names]
    rng.shuffle(pairs)
    pairs = pairs[:1200]

    rows = []
    signup_years = [2022, 2023, 2024, 2025]
    signup_weights = [0.24, 0.23, 0.25, 0.28]
    for i, (first, last) in enumerate(pairs, start=1):
        year = weighted_choice(rng, signup_years, signup_weights)
        if year == 2025:
            start = date(2025, 1, 1)
            span = (date(2025, 11, 15) - start).days
        else:
            start = date(year, 1, 1)
            span = (date(year, 12, 31) - start).days
        signup = start + timedelta(days=int(rng.integers(0, span + 1)))
        rows.append(
            {
                "customer_id": f"CUST-{i:04d}",
                "first_name": first,
                "last_name": last,
                "segment": weighted_choice(rng, SEGMENTS, SEGMENT_WEIGHTS),
                "region": weighted_choice(rng, REGIONS, REGION_WEIGHTS),
                "acquisition_channel": weighted_choice(rng, ACQ_CHANNELS, ACQ_WEIGHTS),
                "signup_date": signup.isoformat(),
            }
        )
    return pd.DataFrame(rows)


def build_products(rng):
    rows = []
    for i, (name, category, price, cost, launch_year) in enumerate(CATALOG, start=1):
        start = date(launch_year, 1, 1)
        span = (date(launch_year, 12, 31) - start).days
        launch = start + timedelta(days=int(rng.integers(0, span + 1)))
        rows.append(
            {
                "product_id": f"PROD-{i:03d}",
                "product_name": name,
                "category": category,
                "unit_price": float(price),
                "unit_cost": float(cost),
                "launch_date": launch.isoformat(),
            }
        )
    return pd.DataFrame(rows)


def build_dataset(seed=SEED):
    rng = np.random.default_rng(seed)
    customers = build_customers(rng)
    products = build_products(rng)

    # Latent loyalty creates realistic repeat buyers and long-tail customers.
    loyalty = rng.gamma(shape=2.2, scale=1.0, size=len(customers))
    customers["loyalty"] = loyalty
    signup_dates = [date.fromisoformat(d) for d in customers["signup_date"]]
    segments = customers["segment"].tolist()

    products_by_category = {
        cat: products[products["category"] == cat].reset_index(drop=True) for cat in CATEGORIES
    }

    # Pre-compute a weighted date pool for each year.
    date_pools = {}
    for year in range(FIRST_ORDER_YEAR, LAST_ORDER_YEAR + 1):
        start = date(year, 1, 1)
        end = date(year, 12, 31)
        days = []
        cursor = start
        while cursor <= end:
            days.append(cursor)
            cursor += timedelta(days=1)
        date_pools[year] = days

    orders_meta = []
    for year in range(FIRST_ORDER_YEAR, LAST_ORDER_YEAR + 1):
        year_end = date(year, 12, 31)
        eligible = np.array([i for i, s in enumerate(signup_dates) if s <= year_end])
        elig_weights = loyalty[eligible]
        elig_probs = elig_weights / elig_weights.sum()
        count = ORDERS_BY_YEAR[year]
        year_days = date_pools[year]

        for _ in range(count):
            ci = int(rng.choice(eligible, p=elig_probs))
            segment = segments[ci]
            # Pick a date, weighted by month and by segment-specific weekday habits.
            month_w = np.array([MONTH_WEIGHTS[d.month - 1] for d in year_days])
            weekday_w = np.array([WEEKDAY_MULTIPLIER[segment][d.weekday()] for d in year_days])
            weights = month_w * weekday_w
            weights = weights / weights.sum()
            chosen_date = year_days[int(rng.choice(len(year_days), p=weights))]
            tries = 0
            while chosen_date < signup_dates[ci] and tries < 25:
                chosen_date = year_days[int(rng.choice(len(year_days), p=weights))]
                tries += 1
            if chosen_date < signup_dates[ci]:
                after = [d for d in year_days if d >= signup_dates[ci]]
                chosen_date = after[int(rng.integers(0, len(after)))]
            hour = int(rng.choice(HOUR_RANGE, p=np.asarray(HOUR_WEIGHTS[segment]) / np.sum(HOUR_WEIGHTS[segment])))
            channel = weighted_choice(rng, ORDER_CHANNELS, CHANNEL_WEIGHTS_BY_SEGMENT[segment])
            orders_meta.append((ci, chosen_date, hour, channel))

    orders_meta.sort(key=lambda r: (r[1], r[2]))

    orders = []
    items = []
    line_seq = 0
    year_seq = {year: 0 for year in range(FIRST_ORDER_YEAR, LAST_ORDER_YEAR + 1)}
    product_factor = PRICE_FACTOR

    for ci, order_date, hour, channel in orders_meta:
        year = order_date.year
        year_seq[year] += 1
        order_id = f"ORD-{year}-{year_seq[year]:05d}"
        cust = customers.iloc[ci]
        segment = cust["segment"]
        orders.append(
            {
                "order_id": order_id,
                "customer_id": cust["customer_id"],
                "order_date": order_date.isoformat(),
                "order_hour": hour,
                "channel": channel,
            }
        )

        line_count = weighted_choice(rng, *LINE_COUNT_CHOICES[segment])
        chosen_products = []
        used_ids = set()
        cat_probs_map = CATEGORY_WEIGHTS_BY_SEGMENT[segment]
        cat_probs = [cat_probs_map[c] for c in CATEGORIES]
        attempts = 0
        while len(chosen_products) < line_count and attempts < 30:
            attempts += 1
            cat = weighted_choice(rng, CATEGORIES, cat_probs)
            cat_products = products_by_category[cat]
            p = cat_products.iloc[int(rng.integers(0, len(cat_products)))]
            if p["product_id"] in used_ids:
                continue
            used_ids.add(p["product_id"])
            chosen_products.append(p)

        for p in chosen_products:
            quantity = weighted_choice(rng, *QUANTITY_CHOICES[segment])
            if segment != "Enterprise" and p["category"] == "Computing":
                quantity = min(quantity, 2)
            factor = product_factor[year]
            unit_price = round(float(p["unit_price"]) * factor, 2)
            unit_cost = round(float(p["unit_cost"]) * factor, 2)
            discount = (
                BASE_DISCOUNT[segment]
                + CHANNEL_DISCOUNT[channel]
                + SEASONAL_PROMO.get(order_date.month, 0.0)
                + float(rng.uniform(0.0, 0.05))
            )
            discount = round(min(max(discount, 0.0), 0.25), 2)
            line_seq += 1
            items.append(
                {
                    "order_line_id": f"LINE-{line_seq:06d}",
                    "order_id": order_id,
                    "product_id": p["product_id"],
                    "quantity": int(quantity),
                    "unit_price": unit_price,
                    "discount": discount,
                    "unit_cost": unit_cost,
                }
            )

    orders_df = pd.DataFrame(orders)
    items_df = pd.DataFrame(items)
    customers_out = customers.drop(columns=["loyalty"])
    return customers_out, products, orders_df, items_df


def load_database(customers, products, orders, items):
    schema = (ROOT / "sql" / "schema.sql").read_text(encoding="utf-8")
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(schema)
    conn.executemany(
        "INSERT INTO customers (customer_id, first_name, last_name, segment, region, acquisition_channel, signup_date) VALUES (?, ?, ?, ?, ?, ?, ?)",
        customers[["customer_id", "first_name", "last_name", "segment", "region", "acquisition_channel", "signup_date"]].itertuples(index=False, name=None),
    )
    conn.executemany(
        "INSERT INTO products (product_id, product_name, category, unit_price, unit_cost, launch_date) VALUES (?, ?, ?, ?, ?, ?)",
        products[["product_id", "product_name", "category", "unit_price", "unit_cost", "launch_date"]].itertuples(index=False, name=None),
    )
    conn.executemany(
        "INSERT INTO orders (order_id, customer_id, order_date, order_hour, channel) VALUES (?, ?, ?, ?, ?)",
        orders[["order_id", "customer_id", "order_date", "order_hour", "channel"]].itertuples(index=False, name=None),
    )
    conn.executemany(
        "INSERT INTO order_items (order_line_id, order_id, product_id, quantity, unit_price, discount, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?)",
        items[["order_line_id", "order_id", "product_id", "quantity", "unit_price", "discount", "unit_cost"]].itertuples(index=False, name=None),
    )
    conn.commit()
    return conn


def write_powerbi_csvs(conn, customers, products):
    POWERBI_DATA_DIR.mkdir(parents=True, exist_ok=True)
    fact = pd.read_sql_query(
        """
        SELECT order_line_id, order_id, order_date, order_hour, channel, customer_id,
               product_id, quantity, unit_price, discount, unit_cost, revenue, cogs, profit
        FROM v_sales
        """,
        conn,
    )
    fact.to_csv(POWERBI_DATA_DIR / "FactSales.csv", index=False)

    dim_customer = customers[["customer_id", "first_name", "last_name", "segment", "region", "acquisition_channel", "signup_date"]].copy()
    dim_customer.insert(1, "customer_name", dim_customer["first_name"] + " " + dim_customer["last_name"])
    dim_customer = dim_customer.drop(columns=["first_name", "last_name"])
    dim_customer.to_csv(POWERBI_DATA_DIR / "DimCustomer.csv", index=False)

    dim_product = products[["product_id", "product_name", "category", "unit_price", "unit_cost", "launch_date"]].copy()
    dim_product.to_csv(POWERBI_DATA_DIR / "DimProduct.csv", index=False)

    dates = pd.date_range("2023-01-01", "2025-12-31", freq="D")
    dim_date = pd.DataFrame({"date": dates})
    dim_date["year"] = dim_date["date"].dt.year
    dim_date["quarter"] = "Q" + dim_date["date"].dt.quarter.astype(str)
    dim_date["month"] = dim_date["date"].dt.month
    dim_date["month_name"] = dim_date["date"].dt.month_name()
    dim_date["month_short"] = dim_date["date"].dt.strftime("%b")
    dim_date["day"] = dim_date["date"].dt.day
    dim_date["day_of_week"] = dim_date["date"].dt.day_name()
    dim_date["day_of_week_num"] = dim_date["date"].dt.weekday + 1
    dim_date["is_weekend"] = (dim_date["date"].dt.weekday >= 5).astype(int)
    dim_date["date"] = dim_date["date"].dt.strftime("%Y-%m-%d")
    dim_date.to_csv(POWERBI_DATA_DIR / "DimDate.csv", index=False)

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    fact.to_csv(RAW_DIR / "sales_flat.csv", index=False)
    dim_customer.to_csv(RAW_DIR / "customers_clean.csv", index=False)


def zip_pack():
    DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)
    top_level = ["README.md", "VantageTheme.json", "DAX_Measures.dax", "Dashboard_Blueprint.md", "PowerQuery_DateTable.m", "Data_Dictionary.md"]
    with zipfile.ZipFile(PACK_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
        for name in top_level:
            path = POWERBI_DIR / name
            if path.exists():
                zf.write(path, arcname=f"Vantage_PowerBI_Pack/{name}")
        for name in ["FactSales.csv", "DimCustomer.csv", "DimProduct.csv", "DimDate.csv"]:
            path = POWERBI_DATA_DIR / name
            if path.exists():
                zf.write(path, arcname=f"Vantage_PowerBI_Pack/data/{name}")
    return PACK_ZIP


def main():
    customers, products, orders, items = build_dataset()
    conn = load_database(customers, products, orders, items)
    write_powerbi_csvs(conn, customers, products)
    zip_path = zip_pack()

    summary = pd.read_sql_query(
        """
        SELECT order_year, COUNT(DISTINCT order_id) AS orders, COUNT(DISTINCT customer_id) AS customers,
               ROUND(SUM(revenue), 2) AS revenue, ROUND(SUM(profit), 2) AS profit,
               ROUND(100.0 * SUM(profit) / SUM(revenue), 1) AS margin_pct
        FROM v_sales GROUP BY order_year ORDER BY order_year
        """,
        conn,
    )
    totals = pd.read_sql_query(
        "SELECT COUNT(*) AS lines, COUNT(DISTINCT order_id) AS orders, ROUND(SUM(revenue), 2) AS revenue, ROUND(SUM(profit), 2) AS profit FROM v_sales",
        conn,
    )
    conn.close()
    print("Vantage data generated.")
    print(summary.to_string(index=False))
    print(totals.to_string(index=False))
    print(f"Database: {DB_PATH}")
    print(f"Power BI pack: {zip_path}")


if __name__ == "__main__":
    main()
