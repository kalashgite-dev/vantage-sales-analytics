"""
Vantage | Sales Intelligence — Flask application
Copyright (c) 2026 Kalash Gite. All rights reserved.
"""

from __future__ import annotations

import io
import json
import os
import re
from pathlib import Path

from flask import Flask, Response, abort, jsonify, render_template, request, send_file, send_from_directory

import analytics

ROOT = Path(__file__).resolve().parent
POWERBI_DIR = ROOT / "powerbi"
DOWNLOAD_DIR = ROOT / "static" / "downloads"
PACK_ZIP = DOWNLOAD_DIR / "vantage-powerbi-pack.zip"

app = Flask(__name__)
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
app.json.sort_keys = False

ALLOWED_YEARS = {2025, 2024, 2023}
COPYRIGHT = "© 2026 Kalash Gite. All rights reserved."


def _meta():
    return analytics.get_meta()


def _read_filters():
    """Validate the shared dashboard filters before they reach SQL."""
    meta = _meta()
    year = request.args.get("year", default=2025, type=int)
    region = request.args.get("region", default="All")
    if year not in ALLOWED_YEARS:
        abort(400, description="Year must be 2025, 2024, or 2023.")
    if region != "All" and region not in meta["regions"]:
        abort(400, description="Unknown region.")
    return year, region


@app.errorhandler(400)
def bad_request(error):
    if request.path.startswith("/api/"):
        return jsonify({"error": getattr(error, "description", "Bad request.")}), 400
    return render_template("index.html"), 400


@app.errorhandler(404)
def not_found(_error):
    if request.path.startswith("/api/"):
        return jsonify({"error": "Not found."}), 404
    return render_template("index.html"), 404


@app.errorhandler(500)
def server_error(_error):
    if request.path.startswith("/api/"):
        return jsonify({"error": "Something went wrong on the server."}), 500
    return render_template("index.html"), 500


@app.get("/")
def index():
    return render_template("index.html", copyright=COPYRIGHT)


@app.get("/api/health")
def health():
    meta = _meta()
    return jsonify({"status": "ok", "orders": meta["orders"], "customers": meta["customers"], "products": meta["products"]})


@app.get("/api/meta")
def api_meta():
    meta = _meta()
    return jsonify({"filters": meta, "copyright": COPYRIGHT, "app": "Vantage | Sales Intelligence"})


@app.get("/api/overview")
def api_overview():
    year, region = _read_filters()
    payload = analytics.overview(year, region)
    payload["meta"]["scope"] = f"FY {year} · {'All regions' if region == 'All' else region}"
    return jsonify(payload)


@app.get("/api/customers")
def api_customers():
    year, region = _read_filters()
    payload = analytics.customers(year, region)
    payload["meta"]["scope"] = f"FY {year} · {'All regions' if region == 'All' else region}"
    return jsonify(payload)


@app.get("/api/products")
def api_products():
    year, region = _read_filters()
    payload = analytics.products(year, region)
    payload["meta"]["scope"] = f"FY {year} · {'All regions' if region == 'All' else region}"
    return jsonify(payload)


@app.get("/api/insights")
def api_insights():
    year, region = _read_filters()
    return jsonify(analytics.insights(year, region))


@app.get("/api/export/sales.csv")
def export_sales_csv():
    year, region = _read_filters()
    df = analytics.export_sales(year, region)
    buffer = io.StringIO()
    df.to_csv(buffer, index=False)
    filename = f"Vantage_Sales_FY{year}_{'All-regions' if region == 'All' else region}.csv"
    return Response(
        buffer.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------------------------------------------------------------------------
# Power BI pack
# ---------------------------------------------------------------------------

POWERBI_FILES = [
    {"key": "readme", "group": "Guide", "name": "README.md", "desc": "Step-by-step build guide and model checks.", "path": "README.md", "filename": "README.md"},
    {"key": "blueprint", "group": "Guide", "name": "Dashboard_Blueprint.md", "desc": "Page-by-page visual layout and field map.", "path": "Dashboard_Blueprint.md", "filename": "Dashboard_Blueprint.md"},
    {"key": "dictionary", "group": "Guide", "name": "Data_Dictionary.md", "desc": "Column definitions, grain, and relationships.", "path": "Data_Dictionary.md", "filename": "Data_Dictionary.md"},
    {"key": "theme", "group": "Design", "name": "VantageTheme.json", "desc": "Custom Power BI theme: cream paper, ink borders, coral and cobalt.", "path": "VantageTheme.json", "filename": "VantageTheme.json"},
    {"key": "dax", "group": "Model", "name": "DAX_Measures.dax", "desc": "18 measures for revenue, margin, growth, customers, and targets.", "path": "DAX_Measures.dax", "filename": "DAX_Measures.dax"},
    {"key": "date_table", "group": "Model", "name": "PowerQuery_DateTable.m", "desc": "Optional M script to create the calendar table.", "path": "PowerQuery_DateTable.m", "filename": "PowerQuery_DateTable.m"},
    {"key": "fact_sales", "group": "Data", "name": "FactSales.csv", "desc": "Order-line fact table with revenue, COGS, and profit.", "path": "data/FactSales.csv", "filename": "FactSales.csv"},
    {"key": "dim_customer", "group": "Data", "name": "DimCustomer.csv", "desc": "1,200 customers with segment, region, and acquisition channel.", "path": "data/DimCustomer.csv", "filename": "DimCustomer.csv"},
    {"key": "dim_product", "group": "Data", "name": "DimProduct.csv", "desc": "42 products across six categories.", "path": "data/DimProduct.csv", "filename": "DimProduct.csv"},
    {"key": "dim_date", "group": "Data", "name": "DimDate.csv", "desc": "Calendar table from 2023-01-01 to 2025-12-31.", "path": "data/DimDate.csv", "filename": "DimDate.csv"},
]
POWERBI_BY_KEY = {item["key"]: item for item in POWERBI_FILES}


def _human_size(num_bytes):
    if num_bytes >= 1_000_000:
        return f"{num_bytes / 1_000_000:.1f} MB"
    if num_bytes >= 1_000:
        return f"{num_bytes / 1_000:.0f} KB"
    return f"{num_bytes} B"


def _parse_dax(text):
    """Turn the DAX comment blocks into named measures for the Power BI pack view."""
    measures = []
    name = None
    desc_lines = []
    code_lines = []
    started_code = False

    def flush():
        if name is not None:
            measures.append(
                {
                    "name": name,
                    "description": " ".join(desc_lines).strip(),
                    "code": "\n".join(code_lines).strip(),
                }
            )

    for raw in text.splitlines():
        line = raw.rstrip()
        if line.startswith("// ==="):
            flush()
            name = line.strip("/= ").strip()
            desc_lines = []
            code_lines = []
            started_code = False
            continue
        if name is None:
            continue
        if line.startswith("//"):
            if not started_code:
                desc_lines.append(line[2:].strip())
            continue
        if not line.strip():
            if started_code:
                code_lines.append("")
            continue
        started_code = True
        code_lines.append(line)
    flush()
    return measures


@app.get("/api/powerbi")
def api_powerbi():
    files = []
    for item in POWERBI_FILES:
        path = POWERBI_DIR / item["path"]
        if path.exists():
            files.append(
                {
                    "key": item["key"],
                    "group": item["group"],
                    "name": item["name"],
                    "desc": item["desc"],
                    "size": _human_size(path.stat().st_size),
                    "url": f"/downloads/powerbi/{item['key']}",
                }
            )

    dax_path = POWERBI_DIR / "DAX_Measures.dax"
    theme_path = POWERBI_DIR / "VantageTheme.json"
    measures = _parse_dax(dax_path.read_text(encoding="utf-8")) if dax_path.exists() else []
    palette = []
    if theme_path.exists():
        palette = json.loads(theme_path.read_text(encoding="utf-8")).get("dataColors", [])
    pack_size = _human_size(PACK_ZIP.stat().st_size) if PACK_ZIP.exists() else "n/a"
    meta = _meta()
    return jsonify(
        {
            "pack": {"size": pack_size, "url": "/downloads/vantage-powerbi-pack.zip", "filename": "Vantage_PowerBI_Pack.zip"},
            "files": files,
            "measures": measures,
            "palette": palette,
            "rows": {"fact_sales": meta["order_lines"], "customers": meta["customers"], "products": meta["products"], "dim_date": 1096},
            "copyright": COPYRIGHT,
        }
    )


@app.get("/downloads/vantage-powerbi-pack.zip")
def download_pack():
    if not PACK_ZIP.exists():
        abort(404)
    return send_from_directory(DOWNLOAD_DIR, PACK_ZIP.name, as_attachment=True, download_name="Vantage_PowerBI_Pack_Kalash_Gite.zip")


@app.get("/downloads/powerbi/<key>")
def download_powerbi_file(key):
    item = POWERBI_BY_KEY.get(key)
    if not item:
        abort(404)
    path = POWERBI_DIR / item["path"]
    if not path.exists():
        abort(404)
    return send_file(path, as_attachment=True, download_name=item["filename"])


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3001"))
    app.run(host="0.0.0.0", port=port, debug=False)
