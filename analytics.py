"""
Vantage | Sales Intelligence — analytics layer
Copyright (c) 2026 Kalash Gite. All rights reserved.

SQL filters the data. Pandas shapes it into KPIs, trends, RFM tiers, and
plain-English findings. Every number shown in the dashboard comes from here.
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "data" / "vantage.db"

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
RFM_ORDER = ["Champions", "Loyal", "New", "Potential", "At Risk", "Hibernating"]
RFM_META = {
    "Champions": {"color": "#FF4D24", "description": "Bought recently, often, and spent the most."},
    "Loyal": {"color": "#2A4CFF", "description": "Consistent buyers with strong recent activity."},
    "New": {"color": "#8B6CFF", "description": "First purchase in this period and still recent."},
    "Potential": {"color": "#B9DF2C", "description": "Recent buyers with room to increase frequency."},
    "At Risk": {"color": "#FFB52E", "description": "Previously active, but not recent. Win them back."},
    "Hibernating": {"color": "#B9B0A2", "description": "Low recency and low frequency. Lowest priority."},
}
DAYPARTS = ["Morning", "Afternoon", "Evening", "Night"]
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _f(value, digits=2):
    if value is None:
        return 0.0
    try:
        if pd.isna(value):
            return 0.0
    except (TypeError, ValueError):
        pass
    return float(round(float(value), digits))


def _i(value):
    try:
        if pd.isna(value):
            return 0
    except (TypeError, ValueError):
        pass
    return int(value)


def _delta(cur, prev):
    if prev is None or prev == 0 or pd.isna(prev):
        return None
    return _f((cur - prev) / prev * 100.0, 1)


def _money(value, digits=0):
    return f"${value:,.{digits}f}"


def _compact(value):
    value = float(value)
    if abs(value) >= 1_000_000:
        return f"${value / 1_000_000:.2f}M"
    if abs(value) >= 1_000:
        return f"${value / 1_000:.0f}K"
    return f"${value:,.0f}"


def _pct(value, digits=1):
    return f"{value:.{digits}f}%"


def _signed_pct(value, digits=1):
    if value is None:
        return "n/a"
    sign = "+" if value >= 0 else "-"
    return f"{sign}{abs(value):.{digits}f}%"


def month_short(month_number):
    return MONTHS[int(month_number) - 1]


def daypart_for_hour(hour):
    hour = int(hour)
    if 6 <= hour <= 11:
        return "Morning"
    if 12 <= hour <= 16:
        return "Afternoon"
    if 17 <= hour <= 21:
        return "Evening"
    return "Night"


# ---------------------------------------------------------------------------
# Data access (SQL)
# ---------------------------------------------------------------------------

def load_sales(year=None, region="All"):
    """Load the sales view with parameterised filters."""
    query = "SELECT * FROM v_sales WHERE 1 = 1"
    params = []
    if year is not None:
        query += " AND order_year = ?"
        params.append(int(year))
    if region and region != "All":
        query += " AND region = ?"
        params.append(region)
    query += " ORDER BY order_date, order_id"
    with get_connection() as conn:
        df = pd.read_sql_query(query, conn, params=params)
    if not df.empty:
        df["order_date"] = pd.to_datetime(df["order_date"])
    return df


def get_meta():
    with get_connection() as conn:
        regions = [r[0] for r in conn.execute("SELECT DISTINCT region FROM customers ORDER BY region")]
        categories = [r[0] for r in conn.execute("SELECT DISTINCT category FROM products ORDER BY category")]
        channels = [r[0] for r in conn.execute("SELECT DISTINCT channel FROM orders ORDER BY channel")]
        segments = [r[0] for r in conn.execute("SELECT DISTINCT segment FROM customers ORDER BY segment")]
        counts = conn.execute(
            "SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM customers) AS customers, (SELECT COUNT(*) FROM products) AS products"
        ).fetchone()
        line_count = conn.execute("SELECT COUNT(*) FROM order_items").fetchone()[0]
    return {
        "years": [2025, 2024],
        "regions": regions,
        "categories": categories,
        "channels": channels,
        "segments": segments,
        "currency": "USD",
        "orders": int(counts["orders"]),
        "customers": int(counts["customers"]),
        "products": int(counts["products"]),
        "order_lines": int(line_count),
        "date_min": "2023-01-01",
        "date_max": "2025-12-31",
    }


# ---------------------------------------------------------------------------
# Core metrics
# ---------------------------------------------------------------------------

def _core_metrics(cur, prev):
    revenue = float(cur["revenue"].sum()) if not cur.empty else 0.0
    profit = float(cur["profit"].sum()) if not cur.empty else 0.0
    orders = int(cur["order_id"].nunique()) if not cur.empty else 0
    customers = int(cur["customer_id"].nunique()) if not cur.empty else 0
    units = int(cur["quantity"].sum()) if not cur.empty else 0
    cogs = float(cur["cogs"].sum()) if not cur.empty else 0.0
    margin = profit / revenue * 100.0 if revenue else 0.0
    aov = revenue / orders if orders else 0.0

    p_revenue = float(prev["revenue"].sum()) if not prev.empty else 0.0
    p_profit = float(prev["profit"].sum()) if not prev.empty else 0.0
    p_orders = int(prev["order_id"].nunique()) if not prev.empty else 0
    p_customers = int(prev["customer_id"].nunique()) if not prev.empty else 0
    p_units = int(prev["quantity"].sum()) if not prev.empty else 0
    p_margin = p_profit / p_revenue * 100.0 if p_revenue else 0.0
    p_aov = p_revenue / p_orders if p_orders else 0.0
    return {
        "revenue": revenue,
        "profit": profit,
        "cogs": cogs,
        "orders": orders,
        "customers": customers,
        "units": units,
        "margin": margin,
        "aov": aov,
        "p_revenue": p_revenue,
        "p_profit": p_profit,
        "p_orders": p_orders,
        "p_customers": p_customers,
        "p_units": p_units,
        "p_margin": p_margin,
        "p_aov": p_aov,
    }


def _customer_frame(cur, all_sales, year):
    """One row per active customer with period and lifetime-to-date signals."""
    if cur.empty:
        return pd.DataFrame(
            columns=[
                "customer_name", "segment", "region", "acquisition_channel", "orders", "revenue",
                "profit", "units", "last_order", "first_order_year", "is_new",
            ]
        )
    first_year = all_sales.groupby("customer_id")["order_date"].min().dt.year
    cust = cur.groupby("customer_id").agg(
        customer_name=("customer_name", "first"),
        segment=("segment", "first"),
        region=("region", "first"),
        acquisition_channel=("acquisition_channel", "first"),
        orders=("order_id", "nunique"),
        revenue=("revenue", "sum"),
        profit=("profit", "sum"),
        units=("quantity", "sum"),
        last_order=("order_date", "max"),
    )
    cust["first_order_year"] = first_year.reindex(cust.index).fillna(year).astype(int)
    cust["is_new"] = cust["first_order_year"] == int(year)
    return cust


def _rfm_view(cust):
    if cust.empty:
        return [], {"count": 0, "share_customers": 0.0, "share_revenue": 0.0}, "No active customers in this slice."
    rfm = cust.copy()
    snapshot = rfm["last_order"].max()
    rfm["recency"] = (snapshot - rfm["last_order"]).dt.days
    rfm["r_score"] = pd.qcut(rfm["recency"].rank(method="first", ascending=True), 5, labels=[5, 4, 3, 2, 1]).astype(int)
    rfm["f_score"] = pd.qcut(rfm["orders"].rank(method="first", ascending=True), 5, labels=[1, 2, 3, 4, 5]).astype(int)
    rfm["m_score"] = pd.qcut(rfm["revenue"].rank(method="first", ascending=True), 5, labels=[1, 2, 3, 4, 5]).astype(int)

    def classify(row):
        r, f, m = int(row["r_score"]), int(row["f_score"]), int(row["m_score"])
        if r >= 4 and f >= 4 and m >= 4:
            return "Champions"
        if r >= 3 and f >= 3:
            return "Loyal"
        if f == 1 and r >= 4:
            return "New"
        if r >= 3:
            return "Potential"
        if r <= 2 and f >= 3:
            return "At Risk"
        return "Hibernating"

    rfm["tier"] = rfm.apply(classify, axis=1)
    total_customers = len(rfm)
    total_revenue = float(rfm["revenue"].sum()) or 1.0
    grouped = rfm.groupby("tier").agg(
        customers=("orders", "size"),
        revenue=("revenue", "sum"),
        avg_spend=("revenue", "mean"),
        avg_orders=("orders", "mean"),
    )
    tiers = []
    for name in RFM_ORDER:
        if name in grouped.index:
            row = grouped.loc[name]
            tiers.append(
                {
                    "name": name,
                    "customers": _i(row["customers"]),
                    "share_customers": _f(row["customers"] / total_customers * 100.0, 1),
                    "revenue": _f(row["revenue"], 2),
                    "share_revenue": _f(row["revenue"] / total_revenue * 100.0, 1),
                    "avg_spend": _f(row["avg_spend"], 2),
                    "avg_orders": _f(row["avg_orders"], 1),
                    "color": RFM_META[name]["color"],
                    "description": RFM_META[name]["description"],
                }
            )
        else:
            tiers.append(
                {
                    "name": name,
                    "customers": 0,
                    "share_customers": 0.0,
                    "revenue": 0.0,
                    "share_revenue": 0.0,
                    "avg_spend": 0.0,
                    "avg_orders": 0.0,
                    "color": RFM_META[name]["color"],
                    "description": RFM_META[name]["description"],
                }
            )
    by_name = {t["name"]: t for t in tiers}
    champion = by_name["Champions"]
    headline = (
        f"Champions are {champion['share_customers']:.1f}% of active customers "
        f"but drive {champion['share_revenue']:.1f}% of revenue."
    )
    risk = by_name["At Risk"]
    risk_info = {
        "count": risk["customers"],
        "share_customers": risk["share_customers"],
        "revenue": risk["revenue"],
        "share_revenue": risk["share_revenue"],
    }
    return tiers, risk_info, headline


def _customer_stats(year, region):
    cur = load_sales(year, region)
    prev = load_sales(year - 1, region) if year > 2023 else pd.DataFrame()
    all_sales = load_sales(None, region)
    cust = _customer_frame(cur, all_sales, year)
    prior_cust = _customer_frame(prev, all_sales, year - 1) if not prev.empty else pd.DataFrame()
    metrics = _core_metrics(cur, prev)

    active = len(cust)
    repeat_rate = float((cust["orders"] > 1).mean() * 100.0) if active else 0.0
    p_active = len(prior_cust)
    p_repeat = float((prior_cust["orders"] > 1).mean() * 100.0) if p_active else 0.0
    rev_per_customer = metrics["revenue"] / active if active else 0.0
    p_rev_per_customer = metrics["p_revenue"] / p_active if p_active else 0.0
    new_revenue_share = float(cust.loc[cust["is_new"], "revenue"].sum() / metrics["revenue"] * 100.0) if metrics["revenue"] else 0.0
    p_new_revenue_share = float(prior_cust.loc[prior_cust["is_new"], "revenue"].sum() / metrics["p_revenue"] * 100.0) if metrics["p_revenue"] and not prior_cust.empty else 0.0
    new_customers = int(cust["is_new"].sum())

    tiers, risk_info, headline = _rfm_view(cust)

    segment = cur.groupby("segment").agg(
        customers=("customer_id", "nunique"),
        orders=("order_id", "nunique"),
        revenue=("revenue", "sum"),
        profit=("profit", "sum"),
        units=("quantity", "sum"),
    )
    segment["aov"] = np.where(segment["orders"] > 0, segment["revenue"] / segment["orders"], 0.0)
    segment["margin"] = np.where(segment["revenue"] > 0, segment["profit"] / segment["revenue"] * 100.0, 0.0)
    segment["share"] = np.where(metrics["revenue"] > 0, segment["revenue"] / metrics["revenue"] * 100.0, 0.0)
    segment_rows = []
    for name, row in segment.sort_values("revenue", ascending=False).iterrows():
        segment_rows.append(
            {
                "name": name,
                "customers": _i(row["customers"]),
                "orders": _i(row["orders"]),
                "revenue": _f(row["revenue"], 2),
                "profit": _f(row["profit"], 2),
                "units": _i(row["units"]),
                "aov": _f(row["aov"], 2),
                "margin": _f(row["margin"], 1),
                "share": _f(row["share"], 1),
            }
        )

    acq = cust.groupby("acquisition_channel").agg(
        active_customers=("orders", "size"),
        new_customers=("is_new", "sum"),
        revenue=("revenue", "sum"),
        orders=("orders", "sum"),
        repeat_rate=("orders", lambda s: (s > 1).mean() * 100.0),
    )
    acq["revenue_per_customer"] = np.where(acq["active_customers"] > 0, acq["revenue"] / acq["active_customers"], 0.0)
    acq["share"] = np.where(metrics["revenue"] > 0, acq["revenue"] / metrics["revenue"] * 100.0, 0.0)
    acq_rows = []
    for name, row in acq.sort_values("revenue", ascending=False).iterrows():
        acq_rows.append(
            {
                "name": name,
                "active_customers": _i(row["active_customers"]),
                "new_customers": _i(row["new_customers"]),
                "revenue": _f(row["revenue"], 2),
                "revenue_per_customer": _f(row["revenue_per_customer"], 2),
                "repeat_rate": _f(row["repeat_rate"], 1),
                "share": _f(row["share"], 1),
            }
        )

    # Buying rhythm: day of week × daypart, counted once per order.
    order_rows = cur.drop_duplicates("order_id")[["order_id", "order_date", "order_hour"]].copy()
    if not order_rows.empty:
        order_rows["weekday"] = order_rows["order_date"].dt.weekday
        order_rows["daypart"] = order_rows["order_hour"].map(daypart_for_hour)
    matrix = [[0 for _ in DAYPARTS] for _ in WEEKDAYS]
    if not order_rows.empty:
        for weekday in range(7):
            for j, part in enumerate(DAYPARTS):
                matrix[weekday][j] = int(
                    len(order_rows[(order_rows["weekday"] == weekday) & (order_rows["daypart"] == part)])
                )

    top_customers = []
    for rank, (cid, row) in enumerate(cust.sort_values("revenue", ascending=False).head(6).iterrows(), start=1):
        top_customers.append(
            {
                "rank": rank,
                "customer_id": cid,
                "customer_name": row["customer_name"],
                "segment": row["segment"],
                "region": row["region"],
                "acquisition_channel": row["acquisition_channel"],
                "orders": _i(row["orders"]),
                "revenue": _f(row["revenue"], 2),
                "share": _f(row["revenue"] / metrics["revenue"] * 100.0, 1) if metrics["revenue"] else 0.0,
                "last_order": row["last_order"].strftime("%d %b %Y"),
                "is_new": bool(row["is_new"]),
            }
        )

    kpis = [
        {
            "id": "active_customers",
            "label": "Active customers",
            "value": active,
            "format": "int",
            "delta": _delta(active, p_active),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}",
            "note": f"{new_customers:,} bought for the first time in FY {year}",
            "spark": [],
            "featured": True,
            "tone": "coral",
        },
        {
            "id": "repeat_rate",
            "label": "Repeat purchase rate",
            "value": repeat_rate,
            "format": "percent1",
            "delta": _f(repeat_rate - p_repeat, 1) if p_active else None,
            "delta_kind": "points",
            "delta_label": f"vs FY {year - 1}",
            "note": "Customers with two or more orders in the period",
            "spark": [],
            "featured": False,
            "tone": "cobalt",
        },
        {
            "id": "rev_per_customer",
            "label": "Revenue per customer",
            "value": rev_per_customer,
            "format": "currency0",
            "delta": _delta(rev_per_customer, p_rev_per_customer),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}",
            "note": f"Average across {active:,} active customers",
            "spark": [],
            "featured": False,
            "tone": "lime",
        },
        {
            "id": "new_revenue_share",
            "label": "New-customer revenue",
            "value": new_revenue_share,
            "format": "percent1",
            "delta": _f(new_revenue_share - p_new_revenue_share, 1) if metrics["p_revenue"] else None,
            "delta_kind": "points",
            "delta_label": f"vs FY {year - 1}",
            "note": "Share of revenue from first-time buyers",
            "spark": [],
            "featured": False,
            "tone": "lilac",
        },
    ]

    return {
        "kpis": kpis,
        "rfm": {"tiers": tiers, "headline": headline, "risk": risk_info},
        "segments": segment_rows,
        "acquisition": acq_rows,
        "heatmap": {"days": WEEKDAYS, "dayparts": DAYPARTS, "values": matrix, "max": int(max(max(r) for r in matrix)) if matrix else 0},
        "top_customers": top_customers,
        "meta": {
            "active_customers": active,
            "repeat_rate": _f(repeat_rate, 1),
            "p_repeat_rate": _f(p_repeat, 1),
            "new_customers": new_customers,
            "rev_per_customer": _f(rev_per_customer, 2),
        },
    }


# ---------------------------------------------------------------------------
# View payloads
# ---------------------------------------------------------------------------

def overview(year, region):
    cur = load_sales(year, region)
    prev = load_sales(year - 1, region) if year > 2023 else pd.DataFrame()
    m = _core_metrics(cur, prev)

    month_rev = cur.groupby("order_month")["revenue"].sum().reindex(range(1, 13), fill_value=0.0)
    month_profit = cur.groupby("order_month")["profit"].sum().reindex(range(1, 13), fill_value=0.0)
    month_orders = cur.groupby("order_month")["order_id"].nunique().reindex(range(1, 13), fill_value=0)
    prev_month_rev = prev.groupby("order_month")["revenue"].sum().reindex(range(1, 13), fill_value=0.0) if not prev.empty else pd.Series([0.0] * 12, index=range(1, 13))
    month_margin = np.where(month_rev.values > 0, month_profit.values / np.where(month_rev.values > 0, month_rev.values, 1) * 100.0, 0.0)
    month_aov = np.where(month_orders.values > 0, month_rev.values / np.where(month_orders.values > 0, month_orders.values, 1), 0.0)

    monthly = [
        {"label": month_short(i), "current": _f(month_rev.loc[i], 2), "previous": _f(prev_month_rev.loc[i], 2)}
        for i in range(1, 13)
    ]
    q_rev = cur.assign(quarter=((cur["order_month"] - 1) // 3 + 1)).groupby("quarter")["revenue"].sum().reindex([1, 2, 3, 4], fill_value=0.0) if not cur.empty else pd.Series([0.0] * 4, index=[1, 2, 3, 4])
    p_q_rev = prev.assign(quarter=((prev["order_month"] - 1) // 3 + 1)).groupby("quarter")["revenue"].sum().reindex([1, 2, 3, 4], fill_value=0.0) if not prev.empty else pd.Series([0.0] * 4, index=[1, 2, 3, 4])
    quarterly = [{"label": f"Q{q}", "current": _f(q_rev.loc[q], 2), "previous": _f(p_q_rev.loc[q], 2)} for q in [1, 2, 3, 4]]

    kpis = [
        {
            "id": "revenue",
            "label": "Net revenue",
            "value": _f(m["revenue"], 2),
            "format": "currency_compact",
            "delta": _delta(m["revenue"], m["p_revenue"]),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}" if m["p_revenue"] else "No prior year",
            "note": f"{m['orders']:,} orders · {m['units']:,} units",
            "spark": [_f(v, 2) for v in month_rev.values],
            "featured": True,
            "tone": "coral",
        },
        {
            "id": "profit",
            "label": "Gross profit",
            "value": _f(m["profit"], 2),
            "format": "currency_compact",
            "delta": _delta(m["profit"], m["p_profit"]),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}" if m["p_profit"] else "No prior year",
            "note": f"{_pct(m['margin'])} margin after cost of goods",
            "spark": [_f(v, 2) for v in month_profit.values],
            "featured": False,
            "tone": "cobalt",
        },
        {
            "id": "margin",
            "label": "Gross margin",
            "value": _f(m["margin"], 1),
            "format": "percent1",
            "delta": _f(m["margin"] - m["p_margin"], 1) if m["p_revenue"] else None,
            "delta_kind": "points",
            "delta_label": f"vs FY {year - 1}" if m["p_revenue"] else "No prior year",
            "note": "Gross profit kept per $100 of revenue",
            "spark": [_f(v, 1) for v in month_margin],
            "featured": False,
            "tone": "lime",
        },
        {
            "id": "aov",
            "label": "Average order value",
            "value": _f(m["aov"], 2),
            "format": "currency0",
            "delta": _delta(m["aov"], m["p_aov"]),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}" if m["p_aov"] else "No prior year",
            "note": f"{m['customers']:,} active customers",
            "spark": [_f(v, 2) for v in month_aov],
            "featured": False,
            "tone": "lilac",
        },
    ]

    # Channel mix respects the active filters.
    channel = cur.groupby("channel").agg(revenue=("revenue", "sum"), profit=("profit", "sum"), orders=("order_id", "nunique")).sort_values("revenue", ascending=False)
    channels = [
        {
            "name": name,
            "revenue": _f(row["revenue"], 2),
            "profit": _f(row["profit"], 2),
            "orders": _i(row["orders"]),
            "share": _f(row["revenue"] / m["revenue"] * 100.0, 1) if m["revenue"] else 0.0,
        }
        for name, row in channel.iterrows()
    ]

    # Region context always shows every region, even when one is selected.
    all_cur = load_sales(year, "All")
    all_prev = load_sales(year - 1, "All") if year > 2023 else pd.DataFrame()
    reg = all_cur.groupby("region").agg(revenue=("revenue", "sum"), profit=("profit", "sum"), orders=("order_id", "nunique"))
    reg_prev = all_prev.groupby("region")["revenue"].sum() if not all_prev.empty else pd.Series(dtype=float)
    total_all = float(all_cur["revenue"].sum()) if not all_cur.empty else 0.0
    regions = []
    for name, row in reg.sort_values("revenue", ascending=False).iterrows():
        prior = float(reg_prev.get(name, 0.0))
        regions.append(
            {
                "name": name,
                "revenue": _f(row["revenue"], 2),
                "profit": _f(row["profit"], 2),
                "orders": _i(row["orders"]),
                "share": _f(row["revenue"] / total_all * 100.0, 1) if total_all else 0.0,
                "delta": _delta(float(row["revenue"]), prior),
                "selected": bool(region == name),
            }
        )

    categories = []
    cat = cur.groupby("category").agg(revenue=("revenue", "sum"), profit=("profit", "sum"), units=("quantity", "sum")).sort_values("revenue", ascending=False)
    for name, row in cat.iterrows():
        categories.append(
            {
                "name": name,
                "revenue": _f(row["revenue"], 2),
                "profit": _f(row["profit"], 2),
                "units": _i(row["units"]),
                "margin": _f(row["profit"] / row["revenue"] * 100.0, 1) if row["revenue"] else 0.0,
                "share": _f(row["revenue"] / m["revenue"] * 100.0, 1) if m["revenue"] else 0.0,
            }
        )

    tops = cur.groupby(["product_id", "product_name", "category"]).agg(
        units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum")
    ).reset_index()
    tops["margin"] = np.where(tops["revenue"] > 0, tops["profit"] / tops["revenue"] * 100.0, 0.0)
    tops = tops.sort_values("revenue", ascending=False).head(8)
    top_products = [
        {
            "rank": idx + 1,
            "name": row["product_name"],
            "category": row["category"],
            "units": _i(row["units"]),
            "revenue": _f(row["revenue"], 2),
            "profit": _f(row["profit"], 2),
            "margin": _f(row["margin"], 1),
            "share": _f(row["revenue"] / m["revenue"] * 100.0, 1) if m["revenue"] else 0.0,
        }
        for idx, (_, row) in enumerate(tops.iterrows())
    ]

    insights = _headline_insights(year, region, limit=3)

    return {
        "kpis": kpis,
        "trend": {"monthly": monthly, "quarterly": quarterly},
        "channels": channels,
        "regions": regions,
        "categories": categories,
        "top_products": top_products,
        "insights": insights,
        "meta": {
            "year": year,
            "region": region,
            "revenue": _f(m["revenue"], 2),
            "orders": m["orders"],
            "customers": m["customers"],
            "units": m["units"],
            "revenue_delta": _delta(m["revenue"], m["p_revenue"]),
            "peak_month": month_short(cur.groupby("order_month")["revenue"].sum().idxmax()) if not cur.empty else "-",
        },
    }


def customers(year, region):
    stats = _customer_stats(year, region)
    cur = load_sales(year, region)
    return {
        "kpis": stats["kpis"],
        "rfm": stats["rfm"],
        "segments": stats["segments"],
        "acquisition": stats["acquisition"],
        "heatmap": stats["heatmap"],
        "top_customers": stats["top_customers"],
        "meta": {
            "year": year,
            "region": region,
            "active_customers": stats["meta"]["active_customers"],
            "repeat_rate": stats["meta"]["repeat_rate"],
            "new_customers": stats["meta"]["new_customers"],
            "orders_per_customer": _f(_core_metrics(cur, pd.DataFrame())["orders"] / stats["meta"]["active_customers"], 1) if stats["meta"]["active_customers"] else 0.0,
        },
    }


def products(year, region):
    cur = load_sales(year, region)
    prev = load_sales(year - 1, region) if year > 2023 else pd.DataFrame()
    m = _core_metrics(cur, prev)

    with get_connection() as conn:
        catalog = pd.read_sql_query("SELECT product_id, product_name, category, unit_price, unit_cost FROM products", conn)

    cur_agg = cur.groupby("product_id").agg(
        units=("quantity", "sum"), orders=("order_id", "nunique"), revenue=("revenue", "sum"), profit=("profit", "sum")
    )
    prev_agg = prev.groupby("product_id").agg(units=("quantity", "sum"), revenue=("revenue", "sum")) if not prev.empty else pd.DataFrame(columns=["units", "revenue"])
    table = catalog.set_index("product_id").join(cur_agg, how="left").join(prev_agg, how="left", rsuffix="_prev")
    for col in ["units", "revenue", "profit", "orders"]:
        table[col] = table[col].fillna(0.0)
    table["units"] = table["units"].astype(int)
    table["orders"] = table["orders"].astype(int)
    table["margin"] = np.where(table["revenue"] > 0, table["profit"] / table["revenue"] * 100.0, 0.0)
    table["share"] = np.where(m["revenue"] > 0, table["revenue"] / m["revenue"] * 100.0, 0.0)
    prev_rev = table["revenue_prev"].fillna(0.0)
    table["growth"] = np.where(prev_rev > 0, (table["revenue"] - prev_rev) / prev_rev * 100.0, np.nan)
    table = table.reset_index().sort_values("revenue", ascending=False)

    product_rows = [
        {
            "product_id": row["product_id"],
            "name": row["product_name"],
            "category": row["category"],
            "units": _i(row["units"]),
            "orders": _i(row["orders"]),
            "revenue": _f(row["revenue"], 2),
            "profit": _f(row["profit"], 2),
            "margin": _f(row["margin"], 1),
            "share": _f(row["share"], 1),
            "growth": None if pd.isna(row["growth"]) else _f(row["growth"], 1),
        }
        for _, row in table.iterrows()
    ]

    sold = table[table["units"] > 0]
    top = sold.sort_values("revenue", ascending=False).head(1)
    top_product = None
    if not top.empty:
        t = top.iloc[0]
        top_product = {"name": t["product_name"], "category": t["category"], "revenue": _f(t["revenue"], 2), "units": _i(t["units"]), "share": _f(t["share"], 1)}
    best_margin = sold.sort_values("margin", ascending=False).head(1)
    best_margin_product = None
    if not best_margin.empty:
        bm = best_margin.iloc[0]
        best_margin_product = {"name": bm["product_name"], "margin": _f(bm["margin"], 1), "revenue": _f(bm["revenue"], 2)}

    scatter = [
        {
            "name": row["name"],
            "category": row["category"],
            "revenue": row["revenue"],
            "margin": row["margin"],
            "units": row["units"],
            "profit": row["profit"],
            "share": row["share"],
        }
        for row in product_rows
        if row["units"] > 0
    ]

    cat = cur.groupby("category").agg(units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum"))
    p_cat = prev.groupby("category")["revenue"].sum() if not prev.empty else pd.Series(dtype=float)
    cat_rows = []
    for name, row in cat.sort_values("revenue", ascending=False).iterrows():
        prior = float(p_cat.get(name, 0.0))
        cat_rows.append(
            {
                "name": name,
                "units": _i(row["units"]),
                "revenue": _f(row["revenue"], 2),
                "profit": _f(row["profit"], 2),
                "margin": _f(row["profit"] / row["revenue"] * 100.0, 1) if row["revenue"] else 0.0,
                "share": _f(row["revenue"] / m["revenue"] * 100.0, 1) if m["revenue"] else 0.0,
                "growth": _delta(float(row["revenue"]), prior),
            }
        )

    kpis = [
        {
            "id": "products_sold",
            "label": "Products with sales",
            "value": int(len(sold)),
            "format": "int",
            "sub": f"out of {len(table)} in the catalogue",
            "delta": None,
            "featured": True,
            "tone": "coral",
        },
        {
            "id": "units",
            "label": "Units sold",
            "value": int(m["units"]),
            "format": "int",
            "delta": _delta(m["units"], m["p_units"]),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}",
            "note": f"Across {m['orders']:,} orders",
            "featured": False,
            "tone": "cobalt",
        },
        {
            "id": "asp",
            "label": "Avg selling price",
            "value": _f(m["revenue"] / m["units"], 2) if m["units"] else 0.0,
            "format": "currency0",
            "delta": _delta(m["revenue"] / m["units"] if m["units"] else 0.0, m["p_revenue"] / m["p_units"] if m["p_units"] else 0.0),
            "delta_kind": "percent",
            "delta_label": f"vs FY {year - 1}",
            "note": "Net of discounts, per unit sold",
            "featured": False,
            "tone": "lilac",
        },
        {
            "id": "margin",
            "label": "Blended gross margin",
            "value": _f(m["margin"], 1),
            "format": "percent1",
            "delta": _f(m["margin"] - m["p_margin"], 1) if m["p_revenue"] else None,
            "delta_kind": "points",
            "delta_label": f"vs FY {year - 1}",
            "note": "Revenue-weighted across the catalogue",
            "featured": False,
            "tone": "lime",
        },
    ]

    return {
        "kpis": kpis,
        "scatter": scatter,
        "categories": cat_rows,
        "products": product_rows,
        "top_product": top_product,
        "best_margin_product": best_margin_product,
        "meta": {"year": year, "region": region, "product_count": len(table), "sold_count": int(len(sold))},
    }


# ---------------------------------------------------------------------------
# Decision brief
# ---------------------------------------------------------------------------

def _headline_insights(year, region, limit=None):
    cur = load_sales(year, region)
    prev = load_sales(year - 1, region) if year > 2023 else pd.DataFrame()
    m = _core_metrics(cur, prev)
    stats = _customer_stats(year, region)
    tiers = {t["name"]: t for t in stats["rfm"]["tiers"]}
    findings = []

    # 1. Growth
    if m["p_revenue"]:
        delta = _delta(m["revenue"], m["p_revenue"])
        verb = "up" if delta >= 0 else "down"
        title = "Momentum is real." if delta >= 0 else "Revenue slipped. Focus on the fix."
        body = (
            f"Net revenue reached {_compact(m['revenue'])} in FY {year}, {verb} {abs(delta):.1f}% from "
            f"{_compact(m['p_revenue'])} in FY {year - 1}. {m['orders']:,} orders did the work."
        )
        metric = _signed_pct(delta)
    else:
        title = "A fresh baseline."
        body = f"Net revenue reached {_compact(m['revenue'])} in FY {year} across {m['orders']:,} orders. No prior-year data is available for comparison."
        metric = _compact(m["revenue"])
    findings.append({"tag": "Growth", "title": title, "body": body, "metric": metric, "metric_label": "revenue growth", "tone": "lime"})

    # 2. Margin
    pt = m["margin"] - m["p_margin"] if m["p_revenue"] else 0.0
    if abs(pt) < 0.25:
        title = "Margin held steady."
        body = f"Gross margin stayed at {m['margin']:.1f}% while revenue changed. Profit rose to {_compact(m['profit'])}; the next gain has to come from mix, not volume alone."
    elif pt > 0:
        title = "Margin is expanding."
        body = f"Gross margin improved {abs(pt):.1f} points to {m['margin']:.1f}%, lifting gross profit to {_compact(m['profit'])}. Protect the mix that made it happen."
    else:
        title = "Margin needs a guardrail."
        body = f"Gross margin fell {abs(pt):.1f} points to {m['margin']:.1f}% even as revenue moved. Check discount depth and the share of lower-margin hardware."
    findings.append({"tag": "Profit", "title": title, "body": body, "metric": _pct(m["margin"]), "metric_label": "gross margin", "tone": "ink"})

    # 3. Portfolio
    cat = cur.groupby("category").agg(revenue=("revenue", "sum"), profit=("profit", "sum"))
    if not cat.empty:
        cat["margin"] = np.where(cat["revenue"] > 0, cat["profit"] / cat["revenue"] * 100.0, 0.0)
        cat = cat.sort_values("revenue", ascending=False)
        top_cat = cat.index[0]
        top_share = cat.loc[top_cat, "revenue"] / m["revenue"] * 100.0 if m["revenue"] else 0.0
        top_cat_margin = cat.loc[top_cat, "margin"]
        margin_cat = cat["margin"].idxmax()
        margin_cat_val = cat.loc[margin_cat, "margin"]
        title = "The margin lives in the small baskets." if margin_cat != top_cat else "Your biggest category also earns the most."
        body = (
            f"{top_cat} brings in {top_share:.1f}% of revenue at a {top_cat_margin:.1f}% gross margin. "
            f"{margin_cat} earns the best margin at {margin_cat_val:.1f}% — attach it to more orders."
        )
        metric = _pct(top_share)
        metric_label = f"{top_cat} share of revenue"
    else:
        title = "No category data in this slice."
        body = "Try a different year or region to see category performance."
        metric = "-"
        metric_label = "category share"
    findings.append({"tag": "Portfolio", "title": title, "body": body, "metric": metric, "metric_label": metric_label, "tone": "coral"})

    # 4. Product
    prod = cur.groupby(["product_id", "product_name", "category"]).agg(revenue=("revenue", "sum"), profit=("profit", "sum"), units=("quantity", "sum")).reset_index()
    if not prod.empty:
        best = prod.sort_values("revenue", ascending=False).iloc[0]
        share = best["revenue"] / m["revenue"] * 100.0 if m["revenue"] else 0.0
        title = f"{best['product_name']} is the headline act."
        body = (
            f"It generated {_compact(best['revenue'])} from {int(best['units']):,} units, or {share:.1f}% of revenue. "
            "Guard its stock position and feature it in the next campaign."
        )
        findings.append({"tag": "Product", "title": title, "body": body, "metric": _compact(best["revenue"]), "metric_label": "from the top product", "tone": "lilac"})

    # 5. Customers
    ch = tiers["Champions"]
    title = "A small core carries the repeat business."
    body = (
        f"Champions are {ch['share_customers']:.1f}% of active customers and bring {ch['share_revenue']:.1f}% of revenue. "
        f"Overall, {stats['meta']['repeat_rate']:.1f}% of active customers ordered more than once; "
        f"{_compact(stats['meta']['rev_per_customer'])} is the average revenue per customer."
    )
    findings.append({"tag": "Customers", "title": title, "body": body, "metric": _pct(stats["meta"]["repeat_rate"]), "metric_label": "repeat purchase rate", "tone": "blue"})

    # 6. Risk
    risk = tiers["At Risk"] if tiers["At Risk"]["customers"] > 0 else tiers["Hibernating"]
    label = "At Risk" if risk["name"] == "At Risk" else "Hibernating"
    body = (
        f"{risk['customers']:,} {label.lower()} customers ({risk['share_customers']:.1f}% of the active base) "
        f"still account for {risk['share_revenue']:.1f}% of revenue. A win-back sprint is the clearest quick win."
    )
    findings.append({"tag": "Risk", "title": "Do not let the quiet tier drift.", "body": body, "metric": f"{risk['customers']:,}", "metric_label": f"{label.lower()} customers", "tone": "amber"})

    # 7. Seasonality
    monthly = cur.groupby("order_month")["revenue"].sum().reindex(range(1, 13), fill_value=0.0)
    if m["revenue"] and monthly.sum() > 0:
        peak_month = int(monthly.idxmax())
        peak_share = monthly.loc[peak_month] / m["revenue"] * 100.0
        nov_dec = (monthly.loc[11] + monthly.loc[12]) / m["revenue"] * 100.0
        title = "The year is won in the last quarter."
        body = (
            f"November and December delivered {nov_dec:.1f}% of annual revenue. {month_short(peak_month)} was the peak month "
            f"at {_compact(monthly.loc[peak_month])}. Plan stock, staffing, and paid media around that window."
        )
        metric = _pct(nov_dec)
        metric_label = "Nov–Dec share of revenue"
    else:
        metric, metric_label = "-", "seasonality"
        body = "Not enough monthly data to read a seasonal pattern in this slice."
    findings.append({"tag": "Seasonality", "title": title, "body": body, "metric": metric, "metric_label": metric_label, "tone": "paper"})

    for idx, item in enumerate(findings, start=1):
        item["number"] = f"{idx:02d}"
    if limit is not None:
        return findings[:limit]
    return findings


# ---------------------------------------------------------------------------
# SQL Lab
# ---------------------------------------------------------------------------

def _sql_lab(year, region):
    region_clause = f"\n  AND region = '{region}'" if region != "All" else ""

    q1 = f"""SELECT
  strftime('%m', order_date) AS month,
  ROUND(SUM(revenue), 2) AS revenue,
  ROUND(SUM(profit), 2) AS gross_profit,
  ROUND(100.0 * SUM(profit) / SUM(revenue), 1) AS margin_pct,
  COUNT(DISTINCT order_id) AS orders
FROM v_sales
WHERE order_year = {int(year)}{region_clause}
GROUP BY strftime('%m', order_date)
ORDER BY month;"""

    q2 = f"""SELECT
  product_name AS product,
  category,
  SUM(quantity) AS units_sold,
  ROUND(SUM(revenue), 2) AS revenue,
  ROUND(SUM(profit), 2) AS gross_profit,
  ROUND(100.0 * SUM(profit) / SUM(revenue), 1) AS margin_pct
FROM v_sales
WHERE order_year = {int(year)}{region_clause}
GROUP BY product_id, product_name, category
ORDER BY gross_profit DESC
LIMIT 5;"""

    q3 = f"""WITH customer_value AS (
  SELECT
    customer_id,
    customer_name,
    segment,
    COUNT(DISTINCT order_id) AS orders,
    ROUND(SUM(revenue), 2) AS revenue,
    MAX(order_date) AS last_order
  FROM v_sales
  WHERE order_year = {int(year)}{region_clause}
  GROUP BY customer_id, customer_name, segment
),
ranked AS (
  SELECT
    *,
    ROW_NUMBER() OVER (ORDER BY revenue DESC) AS value_rank
  FROM customer_value
)
SELECT value_rank, customer_name, segment, orders, revenue, last_order
FROM ranked
WHERE value_rank <= 6
ORDER BY value_rank;"""

    queries = [
        {
            "id": "monthly",
            "title": "Monthly momentum",
            "question": "How did revenue, profit, and margin move month by month?",
            "sql": q1,
            "columns": [
                {"key": "month", "label": "Month", "format": "month"},
                {"key": "revenue", "label": "Revenue", "format": "currency"},
                {"key": "gross_profit", "label": "Gross profit", "format": "currency"},
                {"key": "margin_pct", "label": "Margin", "format": "percent"},
                {"key": "orders", "label": "Orders", "format": "int"},
            ],
        },
        {
            "id": "products",
            "title": "Profit leaders",
            "question": "Which five products turn revenue into the most gross profit?",
            "sql": q2,
            "columns": [
                {"key": "product", "label": "Product", "format": "text"},
                {"key": "category", "label": "Category", "format": "text"},
                {"key": "units_sold", "label": "Units", "format": "int"},
                {"key": "revenue", "label": "Revenue", "format": "currency"},
                {"key": "gross_profit", "label": "Gross profit", "format": "currency"},
                {"key": "margin_pct", "label": "Margin", "format": "percent"},
            ],
        },
        {
            "id": "customers",
            "title": "Customer value leaders",
            "question": "Who are the top six customers by revenue, ranked with a window function?",
            "sql": q3,
            "columns": [
                {"key": "value_rank", "label": "Rank", "format": "int"},
                {"key": "customer_name", "label": "Customer", "format": "text"},
                {"key": "segment", "label": "Segment", "format": "text"},
                {"key": "orders", "label": "Orders", "format": "int"},
                {"key": "revenue", "label": "Revenue", "format": "currency"},
                {"key": "last_order", "label": "Last order", "format": "date"},
            ],
        },
    ]

    with get_connection() as conn:
        for q in queries:
            try:
                rows = [dict(r) for r in conn.execute(q["sql"]).fetchall()]
            except sqlite3.Error as exc:  # pragma: no cover - protects the UI from a broken query
                rows = []
                q["error"] = str(exc)
            q["rows"] = rows
    return queries


def insights(year, region):
    findings = _headline_insights(year, region)
    queries = _sql_lab(year, region)
    return {
        "insights": findings,
        "sql_lab": queries,
        "meta": {
            "year": year,
            "region": region,
            "finding_count": len(findings),
            "query_count": len(queries),
            "scope": f"FY {year} · {'All regions' if region == 'All' else region}",
        },
    }


def export_sales(year, region):
    df = load_sales(year, region)
    if df.empty:
        return df
    out = df[
        ["order_line_id", "order_id", "order_date", "order_hour", "channel", "customer_id", "customer_name",
         "segment", "region", "acquisition_channel", "product_id", "product_name", "category",
         "quantity", "unit_price", "discount", "unit_cost", "revenue", "cogs", "profit"]
    ].copy()
    out["order_date"] = out["order_date"].dt.strftime("%Y-%m-%d")
    return out
