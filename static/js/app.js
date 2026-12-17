/* Vantage | Sales Intelligence — front-end application
   Copyright (c) 2026 Kalash Gite. All rights reserved. */

(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // Constants & icons
  // -------------------------------------------------------------------------

  const VIEWS = ["overview", "customers", "products", "insights", "powerbi"];
  const VIEW_TITLES = {
    overview: "Overview",
    customers: "Customer Behaviour",
    products: "Product Performance",
    insights: "Decision Brief",
    powerbi: "Power BI Pack",
  };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const CATEGORY_COLORS = {
    Audio: "#FF4D24", Wearables: "#2A4CFF", "Smart Home": "#0E8F82",
    Computing: "#16130F", Gaming: "#8B6CFF", Accessories: "#FFB52E",
  };
  const CHANNEL_COLORS = {
    Online: "#FF5A36", Partner: "#C9EF43", Retail: "#B9A8FF",
    Organic: "#2A4CFF", Paid: "#FF4D24", Referral: "#0E8F82", Email: "#8B6CFF", Social: "#FFB52E",
  };
  const SEGMENT_COLORS = { Consumer: "#FF5A36", SMB: "#C9EF43", Enterprise: "#B9A8FF" };

  const STAR_BODY = '<g fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round"><path d="M50 12v76"/><path d="M50 12v76" transform="rotate(60 50 50)"/><path d="M50 12v76" transform="rotate(120 50 50)"/></g><circle cx="50" cy="50" r="7" fill="currentColor" stroke="none"/>';
  const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 9.5 9.5 2.5M4 2.5h5.5V8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ARROW_RIGHT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const DOWNLOAD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const COPY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 3.5v-.3A1.7 1.7 0 0 0 8.8 1.5H4.2A1.7 1.7 0 0 0 2.5 3.2v4.6a1.7 1.7 0 0 0 1.7 1.7h.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const INFO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  const REFRESH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // -------------------------------------------------------------------------
  // DOM & state
  // -------------------------------------------------------------------------

  const viewEl = document.getElementById("view");
  const yearSelect = document.getElementById("yearSelect");
  const regionSelect = document.getElementById("regionSelect");
  const exportBtn = document.getElementById("exportBtn");
  const filterBar = document.getElementById("filterBar");
  const loadBar = document.getElementById("loadBar");
  const tooltipEl = document.getElementById("tooltip");
  const toastEl = document.getElementById("toast");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  const state = {
    view: "overview",
    year: 2025,
    region: "All",
    meta: null,
    data: null,
    cache: new Map(),
    token: 0,
    trendMode: "monthly",
    sqlIndex: 0,
    productFilter: { category: "All", search: "", key: "revenue", dir: "desc" },
  };

  // -------------------------------------------------------------------------
  // Formatting & small helpers
  // -------------------------------------------------------------------------

  const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
  }

  const fmt = {
    num(v) {
      return Math.round(Number(v) || 0).toLocaleString("en-US");
    },
    money(v, digits) {
      const d = digits == null ? 0 : digits;
      return "$" + (Number(v) || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    },
    compact(v) {
      const n = Number(v) || 0;
      if (Math.abs(n) >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
      if (Math.abs(n) >= 1e3) return "$" + Math.round(n / 1e3) + "K";
      return "$" + Math.round(n);
    },
    pct(v, digits) {
      return (Number(v) || 0).toFixed(digits == null ? 1 : digits) + "%";
    },
    signed(v, digits) {
      if (v == null) return "n/a";
      const d = digits == null ? 1 : digits;
      const sign = v > 0 ? "+" : v < 0 ? "\u2212" : "";
      return sign + Math.abs(v).toFixed(d) + "%";
    },
    signedPts(v, digits) {
      if (v == null) return "n/a";
      const d = digits == null ? 1 : digits;
      const sign = v > 0 ? "+" : v < 0 ? "\u2212" : "";
      return sign + Math.abs(v).toFixed(d) + " pts";
    },
    monthFromNumber(m) {
      const i = parseInt(m, 10);
      return MONTHS[i - 1] || String(m);
    },
  };

  function axisMoney(v) {
    if (v >= 1e6) return "$" + (v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1) + "M";
    if (v >= 1e3) return "$" + Math.round(v / 1e3) + "K";
    return "$" + Math.round(v);
  }

  function niceMax(value) {
    if (!(value > 0)) return 1;
    const exp = Math.floor(Math.log10(value));
    const fraction = value / Math.pow(10, exp);
    const choices = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    const nice = choices.find((f) => f >= fraction - 1e-9) || 10;
    return nice * Math.pow(10, exp);
  }

  function catColor(name) { return CATEGORY_COLORS[name] || "#8B6CFF"; }
  function channelColor(name) { return CHANNEL_COLORS[name] || "#B9B0A2"; }
  function segColor(name) { return SEGMENT_COLORS[name] || "#C9EF43"; }

  function smoothPath(points, tension) {
    if (!points.length) return "";
    if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
    const t = tension == null ? 0.16 : tension;
    let d = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) * t;
      const c1y = p1[1] + (p2[1] - p0[1]) * t;
      const c2x = p2[0] - (p3[0] - p1[0]) * t;
      const c2y = p2[1] - (p3[1] - p1[1]) * t;
      d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
    }
    return d;
  }

  function deltaPill(delta, kind, label) {
    let pill;
    if (delta == null) {
      pill = '<span class="delta-pill flat">n/a</span>';
    } else {
      const dir = delta > 0.049 ? "pos" : delta < -0.049 ? "neg" : "flat";
      const text = kind === "points" ? fmt.signedPts(delta) : fmt.signed(delta);
      pill = `<span class="delta-pill ${dir}">${dir === "flat" ? "" : ARROW}${text}</span>`;
    }
    return pill + (label ? `<span class="delta-label">${esc(label)}</span>` : "");
  }

  function deltaRow(kpi) {
    if (kpi.delta == null && !kpi.delta_label) return "";
    return `<div class="delta-row">${deltaPill(kpi.delta, kpi.delta_kind, kpi.delta_label || "")}</div>`;
  }

  function miniDelta(delta) {
    if (delta == null) return '<span class="mini-delta flat">\u2014</span>';
    const dir = delta > 0.049 ? "up" : delta < -0.049 ? "down" : "flat";
    return `<span class="mini-delta ${dir}">${dir === "flat" ? "" : ARROW}${fmt.signed(delta)}</span>`;
  }

  function growthInline(growth) {
    if (growth == null) return '<span class="growth flat">new</span>';
    const dir = growth > 0.049 ? "up" : growth < -0.049 ? "down" : "flat";
    return `<span class="growth ${dir}">${dir === "flat" ? "" : ARROW}${fmt.signed(growth)}</span>`;
  }

  function marginPill(margin) {
    const cls = margin >= 45 ? "hi" : margin >= 30 ? "mid" : "low";
    return `<span class="mini-pill ${cls}">${Number(margin).toFixed(1)}%</span>`;
  }

  function copyButton(text, label) {
    return `<button type="button" class="copy-btn" data-copy="${esc(text)}">${COPY_ICON}<span>${esc(label || "Copy")}</span></button>`;
  }

  function scopeLabel() {
    return `FY ${state.year} \u00b7 ${state.region === "All" ? "All regions" : state.region}`;
  }

  function cacheKey() {
    return state.view === "powerbi" ? "powerbi" : `${state.view}:${state.year}:${state.region}`;
  }

  // -------------------------------------------------------------------------
  // Tooltip, toast, loading, router
  // -------------------------------------------------------------------------

  function showTip(html, event) {
    tooltipEl.innerHTML = html;
    tooltipEl.classList.add("is-visible");
    tooltipEl.setAttribute("aria-hidden", "false");
    const pad = 10;
    const tw = tooltipEl.offsetWidth;
    const th = tooltipEl.offsetHeight;
    let x = event.clientX;
    let y = event.clientY - 14;
    let below = false;
    if (x - tw / 2 < pad) x = tw / 2 + pad;
    if (x + tw / 2 > window.innerWidth - pad) x = window.innerWidth - tw / 2 - pad;
    if (y - th < pad) { y = event.clientY + 22 + th; below = true; }
    tooltipEl.style.left = x + "px";
    tooltipEl.style.top = y + "px";
    tooltipEl.style.transform = "translate(-50%, -100%)";
  }

  function hideTip() {
    tooltipEl.classList.remove("is-visible");
    tooltipEl.setAttribute("aria-hidden", "true");
  }

  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 1900);
  }

  async function copyText(text) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (_err) { ok = false; }
    if (!ok) {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.top = "-1000px";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        document.body.removeChild(area);
      } catch (_err) { ok = false; }
    }
    showToast(ok ? "Copied to clipboard" : "Copy failed. Select the text instead.");
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(fn, wait);
    };
  }

  function getViewFromHash() {
    const raw = (window.location.hash || "").replace(/^#/, "").toLowerCase();
    return VIEWS.includes(raw) ? raw : "overview";
  }

  function syncChrome() {
    navLinks.forEach((link) => {
      if (link.dataset.view === state.view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    filterBar.classList.toggle("is-hidden", state.view === "powerbi");
    if (yearSelect) yearSelect.value = String(state.year);
    if (regionSelect) regionSelect.value = state.region;
    if (exportBtn) exportBtn.href = `/api/export/sales.csv?year=${state.year}&region=${encodeURIComponent(state.region)}`;
    document.title = `${VIEW_TITLES[state.view] || "Overview"} \u2014 Vantage | Kalash Gite`;
  }

  function setLoading(loading, skeleton) {
    loadBar.classList.toggle("is-loading", loading);
    viewEl.setAttribute("aria-busy", loading ? "true" : "false");
    if (loading && skeleton) {
      viewEl.innerHTML = skeletonHTML();
      viewEl.classList.remove("is-refreshing");
      window.scrollTo(0, 0);
    } else if (loading) {
      viewEl.classList.add("is-refreshing");
    } else {
      viewEl.classList.remove("is-refreshing");
    }
  }

  function skeletonHTML() {
    return `<div class="skeleton" aria-hidden="true">
      <div class="sk sk-line"></div><div class="sk sk-title"></div><div class="sk sk-sub"></div>
      <div class="sk-kpis"><div class="sk sk-kpi"></div><div class="sk sk-kpi"></div><div class="sk sk-kpi"></div><div class="sk sk-kpi"></div></div>
      <div class="sk-grid"><div class="sk sk-card"></div><div class="sk sk-card"></div></div>
    </div><p class="sk-note">Running SQL and Pandas\u2026</p>`;
  }

  function renderError(title, message) {
    viewEl.innerHTML = `<div class="error-card"><p class="section-kicker">Something went wrong</p><h2>${esc(title)}</h2><p>${esc(message || "Please try again.")}</p><button type="button" class="btn btn-primary" data-retry>${REFRESH_ICON} Try again</button></div>`;
  }

  async function fetchJSON(url) {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    let body = null;
    try { body = await response.json(); } catch (_err) { body = null; }
    if (!response.ok) throw new Error((body && body.error) || `Request failed (${response.status})`);
    return body;
  }

  async function loadView(options) {
    const opts = options || {};
    const token = ++state.token;
    const key = cacheKey();
    syncChrome();
    const cached = state.cache.get(key);
    setLoading(true, !cached);
    try {
      let data = cached;
      if (!data) {
        const url = state.view === "powerbi"
          ? "/api/powerbi"
          : `/api/${state.view}?year=${state.year}&region=${encodeURIComponent(state.region)}`;
        data = await fetchJSON(url);
        state.cache.set(key, data);
      }
      if (token !== state.token) return;
      state.data = data;
      state.sqlIndex = 0;
      renderCurrent();
      setLoading(false);
      if (opts.scrollTop) window.scrollTo(0, 0);
    } catch (err) {
      if (token !== state.token) return;
      setLoading(false);
      renderError("The data could not load", err && err.message ? err.message : "An unexpected error occurred.");
    }
  }

  async function init() {
    bindGlobalEvents();
    try {
      const meta = await fetchJSON("/api/meta");
      state.meta = meta.filters;
      populateFilters();
    } catch (err) {
      renderError("Vantage could not start", err && err.message ? err.message : "The metadata request failed.");
      return;
    }
    state.view = getViewFromHash();
    await loadView({ scrollTop: false });
  }

  function populateFilters() {
    const meta = state.meta;
    yearSelect.innerHTML = meta.years.map((y) => `<option value="${y}">FY ${y}</option>`).join("");
    regionSelect.innerHTML = '<option value="All">All regions</option>' + meta.regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("");
    if (meta.years.includes(state.year)) yearSelect.value = String(state.year);
    else { state.year = meta.years[0]; yearSelect.value = String(state.year); }
    regionSelect.value = state.region;
    syncChrome();
  }

  // -------------------------------------------------------------------------
  // Shared view components
  // -------------------------------------------------------------------------

  function heroHTML(opts) {
    return `<section class="hero">
      <div class="hero-copy reveal" style="--i:0">
        <span class="hero-eyebrow"><i class="scope-dot"></i>${esc(opts.eyebrow)}</span>
        <h1 class="hero-title">${opts.title}</h1>
        <p class="hero-sub">${esc(opts.sub)}</p>
        ${opts.actions || ""}
      </div>
      <aside class="hero-aside reveal" style="--i:1" aria-label="Current view scope">
        <div class="hero-scope"><div class="hero-scope-top"><i class="scope-dot"></i><span>${opts.scopeTitle}</span></div><small>${opts.scopeNote}</small></div>
        <svg class="hero-star" viewBox="0 0 100 100" aria-hidden="true">${STAR_BODY}</svg>
      </aside>
    </section>`;
  }

  function sectionHead(kicker, title, sub) {
    return `<div class="section-head"><div><p class="section-kicker">${esc(kicker)}</p><h2 class="section-title">${title}</h2></div>${sub ? `<p class="section-sub">${esc(sub)}</p>` : ""}</div>`;
  }

  function formatKpiValue(kpi) {
    if (kpi.format === "currency_compact") return fmt.compact(kpi.value);
    if (kpi.format === "currency0") return fmt.money(kpi.value);
    if (kpi.format === "percent1") return fmt.pct(kpi.value, 1);
    return fmt.num(kpi.value);
  }

  function sparklineSVG(values, tone, featured, uid) {
    const w = 104, h = 42, padX = 3, padY = 5;
    if (!values || values.length < 2) return "";
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    const range = max - min || 1;
    const pts = values.map((v, i) => [padX + (i * (w - 2 * padX)) / (values.length - 1), h - padY - ((v - min) / range) * (h - 2 * padY)]);
    const line = smoothPath(pts, 0.12);
    const area = `${line} L ${w - padX} ${h} L ${padX} ${h} Z`;
    const colors = { coral: "#FF4D24", cobalt: "#2A4CFF", lime: "#7FAF14", lilac: "#8B6CFF" };
    const color = featured ? "#C9EF43" : (colors[tone] || "#2A4CFF");
    const gid = `spark-${String(uid).replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const last = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="${featured ? "0.34" : "0.24"}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${gid})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0].toFixed(2)}" cy="${last[1].toFixed(2)}" r="2.8" fill="${color}" stroke="${featured ? "#16130F" : "#FFFDF8"}" stroke-width="1.4"/></svg>`;
  }

  function renderKpis(kpis, offset) {
    const start = offset == null ? 2 : offset;
    const cards = kpis.map((k, i) => {
      const note = k.note || k.sub || "";
      const spark = k.spark && k.spark.length > 1
        ? `<div class="kpi-spark" aria-hidden="true">${sparklineSVG(k.spark, k.tone, !!k.featured, `${state.view}-${k.id}-${i}`)}</div>`
        : "";
      return `<article class="kpi-card ${k.featured ? "featured" : ""} reveal" style="--i:${start + i}">
        <div class="kpi-top"><span class="kpi-label">${esc(k.label)}</span><span class="kpi-index">${String(i + 1).padStart(2, "0")}</span></div>
        <div class="kpi-value">${formatKpiValue(k)}</div>
        <div class="kpi-bottom"><div class="kpi-main">${deltaRow(k)}${note ? `<p class="kpi-note">${esc(note)}</p>` : ""}</div>${spark}</div>
      </article>`;
    }).join("");
    return `<section class="kpi-grid" aria-label="Key performance indicators">${cards}</section>`;
  }

  // -------------------------------------------------------------------------
  // Overview
  // -------------------------------------------------------------------------

  function renderOverview() {
    const d = state.data;
    const m = d.meta;
    const regionLabel = m.region === "All" ? "All regions" : m.region;
    return heroHTML({
      eyebrow: `Sales intelligence \u00b7 FY ${m.year} \u00b7 ${regionLabel}`,
      title: "The shape of your <em>revenue.</em>",
      sub: "A clear read on growth, margin, and where the next dollar comes from. Filter by year or region, then follow the signal.",
      scopeTitle: `FY ${m.year} \u00b7 ${regionLabel}`,
      scopeNote: "Read from SQLite<br>Synthetic dataset",
    }) + renderKpis(d.kpis, 2)
      + sectionHead("01 / Momentum", "Revenue has a <em>shape.</em>", "Follow the trend, then see which channels carry the number.")
      + `<div class="grid">${trendCardHTML(d)}${donutCardHTML(d)}</div>`
      + sectionHead("02 / Market map", "Where the money <em>moves.</em>", "All five regions stay in view. The selected region is marked in coral.")
      + `<div class="grid">${regionsCardHTML(d)}${categoriesCardHTML(d)}</div>`
      + sectionHead("03 / Product leaders", "What customers vote for with their <em>wallets.</em>", "The eight products with the largest revenue share in this slice.")
      + `<div class="grid">${topProductsCardHTML(d)}${signalsCardHTML(d)}</div>`;
  }

  function trendCardHTML(d) {
    const year = d.meta.year;
    const mode = state.trendMode;
    return `<article class="card col-8 reveal" style="--i:6">
      <div class="card-head">
        <div><p class="card-kicker">Revenue trend</p><h3 class="card-title">Momentum, month by month.</h3></div>
        <div class="segment" role="group" aria-label="Trend granularity">
          <button type="button" data-trend="monthly" class="${mode === "monthly" ? "is-active" : ""}" aria-pressed="${mode === "monthly"}">Monthly</button>
          <button type="button" data-trend="quarterly" class="${mode === "quarterly" ? "is-active" : ""}" aria-pressed="${mode === "quarterly"}">Quarterly</button>
        </div>
      </div>
      <div class="card-body">
        <div class="chart-legend"><span><i class="legend-swatch"></i>FY ${year}</span><span id="prevLegend"><i class="legend-swatch swatch-previous"></i>FY ${year - 1}</span><span class="legend-note">Net revenue \u00b7 USD</span></div>
        <div id="trendChart" class="chart-host chart-host--trend"></div>
      </div>
      <div class="card-foot"><span>Peak month: <strong>${esc(d.meta.peak_month)}</strong> \u00b7 FY ${year} vs FY ${year - 1}</span><span>Source: v_sales</span></div>
    </article>`;
  }

  function drawTrend() {
    const cont = document.getElementById("trendChart");
    if (!cont || !state.data || !state.data.trend) return;
    const trend = state.data.trend[state.trendMode] || state.data.trend.monthly;
    const prevHasData = trend.some((p) => p.previous > 0);
    const prevLegend = document.getElementById("prevLegend");
    if (prevLegend) prevLegend.style.display = prevHasData ? "" : "none";
    const w = Math.max(cont.clientWidth, 250);
    const h = cont.clientHeight || 320;
    const pad = { l: 52, r: 16, t: 30, b: 34 };
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const n = trend.length;
    const year = state.data.meta.year || state.year;
    const prevYear = year - 1;
    const maxVal = Math.max.apply(null, trend.flatMap((p) => [p.current, p.previous]).concat([1]));
    const yMax = niceMax(maxVal * 1.04);
    const x = (i) => pad.l + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
    const y = (v) => pad.t + plotH - (v / yMax) * plotH;
    const curPts = trend.map((p, i) => [x(i), y(p.current)]);
    const prevPts = trend.map((p, i) => [x(i), y(p.previous)]);
    const curLine = smoothPath(curPts, 0.16);
    const prevLine = smoothPath(prevPts, 0.16);
    const baseY = pad.t + plotH;
    const area = `${curLine} L ${x(n - 1).toFixed(2)} ${baseY.toFixed(2)} L ${x(0).toFixed(2)} ${baseY.toFixed(2)} Z`;

    let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Net revenue by ${state.trendMode === "monthly" ? "month" : "quarter"} for FY ${year} compared with FY ${prevYear}">`;
    svg += `<defs><linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A4CFF" stop-opacity="0.26"/><stop offset="0.8" stop-color="#2A4CFF" stop-opacity="0.03"/><stop offset="1" stop-color="#2A4CFF" stop-opacity="0"/></linearGradient></defs>`;
    for (let t = 0; t <= 4; t++) {
      const val = (yMax * t) / 4;
      const yy = y(val);
      svg += `<line class="grid-line" x1="${pad.l}" y1="${yy.toFixed(2)}" x2="${w - pad.r}" y2="${yy.toFixed(2)}"/><text class="axis-label" x="${pad.l - 10}" y="${(yy + 3.5).toFixed(2)}" text-anchor="end">${axisMoney(val)}</text>`;
    }
    const labelStep = n > 6 && w < 430 ? 2 : 1;
    trend.forEach((p, i) => {
      if (i % labelStep === 0 || i === n - 1) {
        svg += `<text class="axis-label" x="${x(i).toFixed(2)}" y="${h - 12}" text-anchor="middle">${esc(p.label)}</text>`;
      }
    });
    svg += `<path class="area-fade" d="${area}" fill="url(#trendArea)"/>`;
    if (prevHasData) {
      svg += `<path class="area-fade" d="${prevLine}" fill="none" stroke="#A79D8F" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    svg += `<path class="line-draw" pathLength="1" d="${curLine}" fill="none" stroke="#2A4CFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    const last = curPts[n - 1];
    svg += `<circle cx="${last[0].toFixed(2)}" cy="${last[1].toFixed(2)}" r="5.5" fill="#FF4D24" stroke="#16130F" stroke-width="2"/>`;
    const pillW = 64, pillH = 23;
    const pillX = Math.min(Math.max(last[0] - pillW + 3, pad.l), w - pad.r - pillW + 3);
    const pillY = Math.max(last[1] - 37, 2);
    svg += `<rect x="${pillX.toFixed(2)}" y="${pillY.toFixed(2)}" width="${pillW}" height="${pillH}" rx="8" fill="#16130F"/><text x="${(pillX + pillW / 2).toFixed(2)}" y="${(pillY + 15.5).toFixed(2)}" text-anchor="middle" font-size="10" font-weight="800" fill="#FBF8F1">${fmt.compact(trend[n - 1].current)}</text>`;
    svg += `<rect class="chart-hit" x="${pad.l}" y="${pad.t - 4}" width="${plotW}" height="${plotH + 4}" fill="transparent" style="cursor:crosshair"/>`;
    svg += `<g class="hover-layer" style="opacity:0"><line x1="0" y1="${pad.t}" x2="0" y2="${baseY}" stroke="#16130F" stroke-width="1" stroke-dasharray="3 4"/><circle class="hv-prev" r="4.5" fill="#A79D8F" stroke="#FFFDF8" stroke-width="2"/><circle class="hv-cur" r="6" fill="#2A4CFF" stroke="#FFFDF8" stroke-width="2.5"/></g>`;
    svg += "</svg>";
    cont.innerHTML = svg;

    const svgEl = cont.querySelector("svg");
    const hit = svgEl.querySelector(".chart-hit");
    const layer = svgEl.querySelector(".hover-layer");
    const line = layer.querySelector("line");
    const curDot = layer.querySelector(".hv-cur");
    const prevDot = layer.querySelector(".hv-prev");
    const move = (event) => {
      const rect = svgEl.getBoundingClientRect();
      const sx = (event.clientX - rect.left) * (w / rect.width);
      const ratio = plotW === 0 ? 0 : (sx - pad.l) / plotW;
      const idx = Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
      const xi = x(idx);
      line.setAttribute("x1", xi);
      line.setAttribute("x2", xi);
      curDot.setAttribute("cx", xi);
      curDot.setAttribute("cy", y(trend[idx].current));
      prevDot.setAttribute("cx", xi);
      prevDot.setAttribute("cy", y(trend[idx].previous));
      prevDot.style.display = prevHasData ? "" : "none";
      layer.style.opacity = "1";
      const title = state.trendMode === "monthly" ? `${trend[idx].label} ${year}` : `${trend[idx].label} \u00b7 FY ${year}`;
      const html = `<span class="tip-sub">${state.trendMode === "monthly" ? "Net revenue \u00b7 monthly" : "Net revenue \u00b7 quarterly"}</span><span class="tip-title">${esc(title)}</span><div class="tip-row"><span>FY ${year}</span><b>${fmt.money(trend[idx].current)}</b></div><div class="tip-row"><span>FY ${prevYear}</span><b>${prevHasData ? fmt.money(trend[idx].previous) : "\u2014"}</b></div>`;
      showTip(html, event);
    };
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerdown", move);
    const leave = () => { layer.style.opacity = "0"; hideTip(); };
    hit.addEventListener("pointerleave", leave);
    hit.addEventListener("pointercancel", leave);
  }

  function donutCardHTML(d) {
    const channels = d.channels;
    const top = channels[0];
    const topAov = channels.slice().sort((a, b) => b.revenue / b.orders - a.revenue / a.orders)[0];
    const legend = channels.map((c) => `<div class="legend-row"><span class="legend-dot" style="background:${channelColor(c.name)}"></span><span class="legend-name">${esc(c.name)}</span><span class="legend-value">${c.share.toFixed(1)}%</span><span class="legend-sub">${fmt.compact(c.revenue)} \u00b7 ${fmt.num(c.orders)} orders</span></div>`).join("");
    let foot = "";
    if (top && topAov) {
      foot = top.name === topAov.name
        ? `${esc(top.name)} leads on revenue and on average order value.`
        : `${esc(top.name)} leads on revenue share. ${esc(topAov.name)} has the highest average order value.`;
    }
    return `<article class="card card--ink donut-card col-4 reveal" style="--i:7">
      <div class="card-head"><div><p class="card-kicker">Channel mix</p><h3 class="card-title">Where revenue comes from.</h3></div></div>
      <div class="card-body">
        <div class="donut-layout"><div class="donut-chart"><div id="channelDonut" class="chart-host chart-host--donut"></div></div><div class="donut-legend">${legend}</div></div>
        <div class="card-foot"><i class="scope-dot"></i><span>${foot}</span></div>
      </div>
    </article>`;
  }

  function drawDonut() {
    const cont = document.getElementById("channelDonut");
    if (!cont || !state.data || !state.data.channels) return;
    const channels = state.data.channels;
    const total = channels.reduce((sum, c) => sum + c.revenue, 0);
    const w = Math.max(cont.clientWidth, 140);
    const h = cont.clientHeight || 178;
    const cx = w / 2, cy = h / 2;
    const r = Math.max(38, Math.min(w, h) / 2 - 24);
    const sw = Math.min(24, Math.max(18, r * 0.36));
    const C = 2 * Math.PI * r;
    let offset = 0;
    let rings = "";
    channels.forEach((c, i) => {
      const len = total > 0 ? (c.revenue / total) * C : 0;
      const gap = Math.min(2.4, len * 0.12);
      const dash = Math.max(len - gap, 0.4);
      rings += `<circle class="donut-seg" data-index="${i}" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${channelColor(c.name)}" stroke-width="${sw}" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      offset += len;
    });
    cont.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Revenue share by channel: ${channels.map((c) => `${c.name} ${c.share.toFixed(1)} percent`).join(", ")}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(251,248,241,0.12)" stroke-width="${sw}"/>${rings}<text class="donut-total" x="${cx}" y="${cy + 2}" text-anchor="middle">${fmt.compact(total)}</text><text class="donut-cap" x="${cx}" y="${cy + 18}" text-anchor="middle">NET REVENUE</text></svg>`;
    const segs = Array.from(cont.querySelectorAll(".donut-seg"));
    segs.forEach((seg) => {
      const c = channels[Number(seg.dataset.index)];
      const enter = (event) => {
        seg.setAttribute("stroke-width", String(sw + 5));
        segs.forEach((other) => { if (other !== seg) other.style.opacity = "0.42"; });
        showTip(`<span class="tip-sub">Channel mix</span><span class="tip-title">${esc(c.name)}</span><div class="tip-row"><span>Revenue</span><b>${fmt.money(c.revenue)}</b></div><div class="tip-row"><span>Share</span><b>${c.share.toFixed(1)}%</b></div><div class="tip-row"><span>Orders</span><b>${fmt.num(c.orders)}</b></div>`, event);
      };
      seg.addEventListener("pointerenter", enter);
      seg.addEventListener("pointermove", enter);
      const leave = () => {
        seg.setAttribute("stroke-width", String(sw));
        segs.forEach((other) => { other.style.opacity = "1"; });
        hideTip();
      };
      seg.addEventListener("pointerleave", leave);
      seg.addEventListener("pointercancel", leave);
    });
  }

  function regionsCardHTML(d) {
    const regions = d.regions;
    const max = Math.max.apply(null, regions.map((r) => r.revenue).concat([1]));
    const rows = regions.map((r, i) => `<div class="region-row ${r.selected ? "is-selected" : ""}">
      <span class="region-rank">${String(i + 1).padStart(2, "0")}</span>
      <div class="region-main">
        <div class="region-top"><span class="region-name">${esc(r.name)}</span>${r.selected ? '<span class="region-badge">Viewing</span>' : ""}<span class="region-share">${r.share.toFixed(1)}% share</span></div>
        <div class="region-bar"><span style="width:${Math.max((r.revenue / max) * 100, 3).toFixed(1)}%"></span></div>
        <div class="region-sub">${fmt.num(r.orders)} orders \u00b7 ${fmt.compact(r.profit)} gross profit</div>
      </div>
      <div class="region-right"><span class="region-revenue">${fmt.compact(r.revenue)}</span>${miniDelta(r.delta)}</div>
    </div>`).join("");
    return `<article class="card col-5 reveal" style="--i:8">
      <div class="card-head"><div><p class="card-kicker">Regional footprint</p><h3 class="card-title">Who is carrying the map.</h3></div></div>
      <div class="card-body"><div class="region-list">${rows}</div></div>
      <div class="card-foot"><span>Revenue with year-over-year change \u00b7 all regions shown for context</span></div>
    </article>`;
  }

  function categoriesCardHTML(d) {
    const rows = d.categories.map((c) => `<div class="cat-row">
      <div class="cat-top"><span class="cat-name"><i class="cat-dot" style="background:${catColor(c.name)}"></i>${esc(c.name)}</span><span class="cat-margin">${c.margin.toFixed(1)}% margin</span></div>
      <div class="cat-bar"><span style="width:${Math.max(c.share, 1.5).toFixed(1)}%;background:${catColor(c.name)}"></span></div>
      <div class="cat-bottom"><span><strong>${fmt.compact(c.profit)}</strong> gross profit</span><span><strong>${c.share.toFixed(1)}%</strong> of revenue</span></div>
    </div>`).join("");
    return `<article class="card col-7 reveal" style="--i:9">
      <div class="card-head"><div><p class="card-kicker">Category economics</p><h3 class="card-title">Revenue share meets margin.</h3></div></div>
      <div class="card-body"><div class="cat-list">${rows}</div></div>
      <div class="card-foot"><span>Bar length = share of net revenue \u00b7 margin = gross profit \u00f7 revenue</span></div>
    </article>`;
  }

  function topProductsCardHTML(d) {
    const rows = d.top_products.map((p) => `<tr>
      <td><span class="rank ${p.rank <= 3 ? "top" : ""}">${p.rank}</span></td>
      <td><div class="cell-product"><div><strong>${esc(p.name)}</strong><span class="cell-meta">${fmt.num(p.units)} units \u00b7 ${fmt.compact(p.profit)} profit</span></div></div></td>
      <td><span class="tag"><i class="cat-dot" style="background:${catColor(p.category)}"></i>${esc(p.category)}</span></td>
      <td class="num"><strong>${fmt.compact(p.revenue)}</strong></td>
      <td class="num">${marginPill(p.margin)}</td>
      <td><div class="share-cell"><span class="share-bar"><span style="width:${Math.max(p.share, 1.5).toFixed(1)}%;background:${catColor(p.category)}"></span></span><span class="share-num">${p.share.toFixed(1)}%</span></div></td>
    </tr>`).join("");
    return `<article class="card col-8 reveal" style="--i:10">
      <div class="card-head"><div><p class="card-kicker">Product leaders</p><h3 class="card-title">The top eight by net revenue.</h3></div></div>
      <div class="card-body card-body--flush" style="padding-top:10px">
        <div class="table-wrap"><table class="data-table overview-products"><thead><tr><th>#</th><th>Product</th><th>Category</th><th class="num">Revenue</th><th class="num">Margin</th><th>Share</th></tr></thead><tbody>${rows}</tbody></table></div>
      </div>
      <div class="card-foot"><span>Ranked by net revenue in ${esc(scopeLabel())}</span><a class="link-arrow" href="#products">See all ${state.meta.products} products ${ARROW_RIGHT}</a></div>
    </article>`;
  }

  function signalsCardHTML(d) {
    const items = d.insights.map((ins) => `<div class="signal-item">
      <span class="signal-num">${esc(ins.number)}</span>
      <div><span class="signal-tag">${esc(ins.tag)}</span><h4 class="signal-title">${esc(ins.title)}</h4><p class="signal-text">${esc(ins.body)}</p></div>
    </div>`).join("");
    return `<article class="card card--cobalt col-4 reveal" style="--i:11;overflow:hidden">
      <svg class="signal-decor" viewBox="0 0 100 100" aria-hidden="true">${STAR_BODY}</svg>
      <div class="card-head"><div><p class="card-kicker">What stands out</p><h3 class="card-title">Three signals worth your attention.</h3></div></div>
      <div class="signal-body-wrap"><div class="signal-list">${items}</div><div class="signal-footer"><a class="link-arrow" href="#insights">Read the full brief ${ARROW_RIGHT}</a></div></div>
    </article>`;
  }

  // -------------------------------------------------------------------------
  // Customers
  // -------------------------------------------------------------------------

  function renderCustomers() {
    const d = state.data;
    const m = d.meta;
    const regionLabel = m.region === "All" ? "All regions" : m.region;
    return heroHTML({
      eyebrow: `Customer behaviour \u00b7 FY ${m.year} \u00b7 ${regionLabel}`,
      title: "Who comes back. <em>And why.</em>",
      sub: "Value tiers, buying rhythms, and the channels that bring people in. See who funds the business today \u2014 and who needs a nudge.",
      scopeTitle: `FY ${m.year} \u00b7 ${regionLabel}`,
      scopeNote: `${fmt.num(m.active_customers)} active customers<br>RFM scored with Pandas`,
    }) + renderKpis(d.kpis, 2)
      + sectionHead("01 / Value tiers", "Not all customers are <em>equal.</em>", "RFM tiers combine recency, order frequency, and spend for every active customer in this slice.")
      + `<div class="grid">${rfmCardHTML(d)}${segmentsCardHTML(d)}</div>`
      + sectionHead("02 / Acquisition & rhythm", "Where they come from. <em>When they buy.</em>", "Compare channel quality, then see which dayparts carry the most orders.")
      + `<div class="grid">${acquisitionCardHTML(d)}${heatmapCardHTML(d)}</div>`
      + sectionHead("03 / Top accounts", "The customers behind the <em>number.</em>", "Six largest accounts in the current slice. Scan the columns to see concentration.")
      + topCustomersCardHTML(d);
  }

  function rfmCardHTML(d) {
    const tiers = d.rfm.tiers;
    const stack = tiers.filter((t) => t.share_revenue > 0).map((t) => {
      const fg = t.name === "Loyal" ? "#FBF8F1" : "#16130F";
      return `<span class="rfm-seg" style="flex:${t.share_revenue} 1 0;background:${t.color};color:${fg}" title="${esc(t.name)}: ${t.share_revenue.toFixed(1)}% of revenue">${t.share_revenue >= 8 ? Math.round(t.share_revenue) + "%" : ""}</span>`;
    }).join("");
    const rows = tiers.map((t) => `<div class="rfm-row">
      <div class="rfm-who"><span class="rfm-dot" style="background:${t.color}"></span><div><strong>${esc(t.name)}</strong><small>${esc(t.description)}</small></div></div>
      <div class="rfm-stat"><span>${fmt.num(t.customers)}</span><small>${t.share_customers.toFixed(1)}% of customers</small></div>
      <div class="rfm-rev"><div class="rfm-rev-top"><strong>${fmt.compact(t.revenue)}</strong><span>${t.share_revenue.toFixed(1)}% of revenue</span></div><div class="rfm-bar"><span style="width:${Math.max(t.share_revenue, 1).toFixed(1)}%;background:${t.color}"></span></div></div>
      <div class="rfm-stat"><span>${fmt.money(t.avg_spend)}</span><small>avg. spend \u00b7 ${t.avg_orders.toFixed(1)} orders</small></div>
    </div>`).join("");
    return `<article class="card col-7 reveal" style="--i:6">
      <div class="card-head"><div><p class="card-kicker">Customer value ladder</p><h3 class="card-title">A few tiers do the heavy lifting.</h3></div></div>
      <div class="card-body">
        <div class="rfm-stack" aria-hidden="true">${stack}</div>
        <div class="rfm-head"><span>Customer tier</span><span>Customers</span><span>Revenue</span><span>Avg. spend</span></div>
        <div class="rfm-list">${rows}</div>
        <div class="rfm-callout"><i class="scope-dot"></i><span><strong>${esc(d.rfm.headline)}</strong> Use this tier for early access and referral asks.</span></div>
      </div>
      <div class="card-foot"><span>RFM scored with Pandas quintiles \u00b7 recency snapshot = latest order date in the slice</span></div>
    </article>`;
  }

  function segmentsCardHTML(d) {
    const segs = d.segments;
    const rows = segs.map((s) => `<div class="seg-row">
      <div class="seg-top"><span class="seg-name"><i class="cat-dot" style="background:${segColor(s.name)}"></i>${esc(s.name)}</span><span class="seg-share">${s.share.toFixed(1)}% of revenue</span></div>
      <div class="seg-metrics"><strong>${fmt.compact(s.revenue)}</strong><span>${fmt.num(s.customers)} customers \u00b7 ${fmt.num(s.orders)} orders \u00b7 ${fmt.money(s.aov)} AOV \u00b7 ${s.margin.toFixed(1)}% margin</span></div>
      <div class="seg-bar"><span style="width:${Math.max(s.share, 2).toFixed(1)}%;background:${segColor(s.name)}"></span></div>
    </div>`).join("");
    let foot = "Revenue share by customer segment.";
    if (segs.length) {
      const bestMargin = segs.slice().sort((a, b) => b.margin - a.margin)[0];
      const bestAov = segs.slice().sort((a, b) => b.aov - a.aov)[0];
      foot = `<strong>${esc(bestMargin.name)}</strong> keeps the highest margin at ${bestMargin.margin.toFixed(1)}%; <strong>${esc(bestAov.name)}</strong> writes the biggest orders at ${fmt.money(bestAov.aov)} AOV.`;
    }
    return `<article class="card card--ink col-5 reveal" style="--i:7">
      <div class="card-head"><div><p class="card-kicker">Customer segments</p><h3 class="card-title">Who writes the biggest cheques.</h3></div></div>
      <div class="card-body seg-body"><div class="seg-list">${rows}</div></div>
      <div class="card-foot"><span>${foot}</span></div>
    </article>`;
  }

  function acquisitionCardHTML(d) {
    const rows = d.acquisition.map((c) => `<div class="acq-row">
      <div class="acq-top"><span class="acq-name"><i class="cat-dot" style="background:${channelColor(c.name)}"></i>${esc(c.name)}</span><span class="acq-revenue">${fmt.compact(c.revenue)} <span>${c.share.toFixed(1)}%</span></span></div>
      <div class="acq-bar"><span style="width:${Math.max(c.share, 2).toFixed(1)}%;background:${channelColor(c.name)}"></span></div>
      <div class="acq-meta"><span><b>${fmt.num(c.active_customers)}</b> active</span><span><b>${fmt.num(c.new_customers)}</b> new</span><span><b>${fmt.money(c.revenue_per_customer)}</b> / customer</span><span><b>${c.repeat_rate.toFixed(1)}%</b> repeat</span></div>
    </div>`).join("");
    return `<article class="card col-7 reveal" style="--i:8">
      <div class="card-head"><div><p class="card-kicker">Acquisition quality</p><h3 class="card-title">Which channels bring good customers.</h3></div></div>
      <div class="card-body"><div class="acq-list">${rows}</div></div>
      <div class="card-foot"><span>New = first order in FY ${d.meta.year} \u00b7 repeat = two or more orders in the period</span></div>
    </article>`;
  }

  function heatmapCardHTML(d) {
    const h = d.heatmap;
    const total = h.values.flat().reduce((a, b) => a + b, 0) || 1;
    const max = h.max || 1;
    let maxR = 0, maxC = 0, maxV = -1;
    h.values.forEach((row, r) => row.forEach((v, c) => { if (v > maxV) { maxV = v; maxR = r; maxC = c; } }));
    let cells = '<span class="heat-corner"></span>' + h.dayparts.map((p) => `<span class="heat-col">${esc(p)}</span>`).join("");
    h.days.forEach((day, r) => {
      cells += `<span class="heat-row-label">${esc(day)}</span>`;
      h.values[r].forEach((v, c) => {
        const alpha = v <= 0 ? 0 : 0.08 + (v / max) * 0.9;
        const bg = v <= 0 ? "#f0ebe2" : `rgba(42,76,255,${alpha.toFixed(2)})`;
        const fg = v > 0 && alpha > 0.55 ? "#fbf8f1" : "#16130f";
        cells += `<div class="heat-cell" style="background:${bg};color:${fg}" title="${esc(h.days[r])} \u00b7 ${esc(h.dayparts[c])}: ${fmt.num(v)} orders (${((v / total) * 100).toFixed(1)}% of total)">${v > 0 ? fmt.num(v) : "\u00b7"}</div>`;
      });
    });
    const peak = maxV > 0 ? `${h.days[maxR]} \u00b7 ${h.dayparts[maxC]}` : "\u2014";
    return `<article class="card col-5 reveal" style="--i:9">
      <div class="card-head"><div><p class="card-kicker">Buying rhythm</p><h3 class="card-title">When the orders land.</h3></div></div>
      <div class="card-body">
        <div class="heat-grid" role="img" aria-label="Heatmap of order counts by weekday and daypart">${cells}</div>
        <div class="heat-legend"><span>Fewer</span><span class="heat-gradient"></span><span>More</span><span style="margin-left:auto">${fmt.num(total)} orders</span></div>
        <p class="heat-foot"><i class="scope-dot" style="display:inline-block;margin-right:7px;vertical-align:1px"></i>Peak slot: <strong>${peak}</strong> with ${fmt.num(maxV)} orders. Evening is prime buying time.</p>
      </div>
    </article>`;
  }

  function topCustomersCardHTML(d) {
    const rows = d.top_customers.map((c) => `<tr>
      <td><span class="rank ${c.rank <= 3 ? "top" : ""}">${c.rank}</span></td>
      <td><div class="cell-product"><div><strong>${esc(c.customer_name)}${c.is_new ? ' <span class="tag tag--lime" style="margin-left:5px">New</span>' : ""}</strong><span class="cell-meta">${esc(c.customer_id)} \u00b7 since ${esc(c.acquisition_channel)}</span></div></div></td>
      <td><span class="tag"><i class="cat-dot" style="background:${c.segment === "Enterprise" ? "#8B6CFF" : c.segment === "SMB" ? "#2A4CFF" : "#FF4D24"}"></i>${esc(c.segment)}</span></td>
      <td>${esc(c.region)}</td>
      <td class="num">${fmt.num(c.orders)}</td>
      <td class="num"><strong>${fmt.money(c.revenue)}</strong></td>
      <td><div class="share-cell"><span class="share-bar"><span style="width:${Math.max(c.share, 1.5).toFixed(1)}%;background:var(--coral)"></span></span><span class="share-num">${c.share.toFixed(1)}%</span></div></td>
      <td>${esc(c.last_order)}</td>
    </tr>`).join("");
    const topShare = d.top_customers.reduce((sum, c) => sum + c.share, 0);
    return `<article class="card col-12 reveal" style="--i:10">
      <div class="card-head"><div><p class="card-kicker">Top accounts</p><h3 class="card-title">Six customers, one clear pattern.</h3></div><span class="table-count">Sorted by revenue \u00b7 ${esc(scopeLabel())}</span></div>
      <div class="card-body card-body--flush" style="padding-top:10px">
        <div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Customer</th><th>Segment</th><th>Region</th><th class="num">Orders</th><th class="num">Revenue</th><th>Share</th><th>Last order</th></tr></thead><tbody>${rows}</tbody></table></div>
      </div>
      <div class="card-foot"><span>Concentration check: these ${d.top_customers.length} accounts represent <strong>${topShare.toFixed(1)}%</strong> of revenue in this slice.</span><span class="table-hint">Swipe the table sideways to see all columns \u2192</span></div>
    </article>`;
  }

  // -------------------------------------------------------------------------
  // Products
  // -------------------------------------------------------------------------

  function qsa(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  const SORT_LABELS = { name: "Product", category: "Category", units: "Units", revenue: "Revenue", profit: "Gross profit", margin: "Margin", growth: "YoY growth", share: "Revenue share" };

  function productCategories() {
    const metaCats = state.meta ? state.meta.categories : [];
    return Object.keys(CATEGORY_COLORS).filter((c) => metaCats.includes(c));
  }

  function renderProducts() {
    const d = state.data;
    const m = d.meta;
    const regionLabel = m.region === "All" ? "All regions" : m.region;
    return heroHTML({
      eyebrow: `Product performance \u00b7 FY ${m.year} \u00b7 ${regionLabel}`,
      title: "What sells. <em>What earns.</em>",
      sub: "Revenue is vanity, margin is sanity. See both across the catalogue, then find the products that deserve more shelf space.",
      scopeTitle: `FY ${m.year} \u00b7 ${regionLabel}`,
      scopeNote: `${m.sold_count} of ${m.product_count} products sold<br>Bubble size = units sold`,
    }) + renderKpis(d.kpis, 2)
      + sectionHead("01 / Product map", "Every product, plotted by <em>value.</em>", "Bubble size shows units sold. Dashed crosshairs split the catalogue at median revenue and median margin.")
      + `<div class="grid">${scatterCardHTML(d)}${productCatsCardHTML(d)}</div>`
      + sectionHead("02 / Full catalogue", "Search, sort, and find the <em>outliers.</em>", `${m.product_count} products \u00b7 FY ${m.year} \u00b7 ${regionLabel}`)
      + productsTableCardHTML(d);
  }

  function scatterCardHTML(d) {
    const keys = productCategories().map((name) => `<button type="button" class="scatter-key" data-category="${esc(name)}" aria-pressed="false"><i class="cat-dot" style="background:${catColor(name)}"></i>${esc(name)}</button>`).join("");
    return `<article class="card col-8 reveal" style="--i:6">
      <div class="card-head"><div><p class="card-kicker">Portfolio map</p><h3 class="card-title">Revenue vs. gross margin.</h3></div><span class="chart-note">X = net revenue (log) \u00b7 Y = gross margin</span></div>
      <div class="card-body">
        <div class="scatter-legend">${keys}</div>
        <div id="productScatter" class="chart-host chart-host--scatter"></div>
      </div>
      <div class="card-foot"><span>Hover a bubble for detail. Log scale spreads the long tail; dashed lines mark the medians.</span><span>${d.scatter.length} products with sales</span></div>
    </article>`;
  }

  function productCatsCardHTML(d) {
    const rows = d.categories.map((c) => `<div class="cat-row">
      <div class="cat-top"><span class="cat-name"><i class="cat-dot" style="background:${catColor(c.name)}"></i>${esc(c.name)}</span><span class="cat-margin">${c.margin.toFixed(1)}% margin</span></div>
      <div class="cat-bar"><span style="width:${Math.max(c.share, 2).toFixed(1)}%;background:${catColor(c.name)}"></span></div>
      <div class="cat-bottom"><span><strong>${fmt.compact(c.profit)}</strong> gross profit</span><span>${c.growth == null ? "no prior year" : miniDelta(c.growth) + " YoY"}</span></div>
    </div>`).join("");
    const bm = d.best_margin_product;
    const spotlight = bm ? `<div class="spotlight"><div><small>Highest margin product</small><strong>${esc(bm.name)}</strong></div><span>${bm.margin.toFixed(1)}%</span></div>` : "";
    return `<article class="card card--ink cat-card col-4 reveal" style="--i:7">
      <div class="card-head"><div><p class="card-kicker">Category economics</p><h3 class="card-title">Revenue share, meet margin.</h3></div></div>
      <div class="card-body"><div class="cat-list">${rows}</div>${spotlight}</div>
      <div class="card-foot"><span>Bar length = share of net revenue \u00b7 change vs FY ${d.meta.year - 1}</span></div>
    </article>`;
  }

  function productsTableCardHTML(d) {
    const chips = ['<button type="button" class="chip" data-category="All" aria-pressed="true">All</button>'].concat(productCategories().map((name) => `<button type="button" class="chip" data-category="${esc(name)}" aria-pressed="false">${esc(name)}</button>`)).join("");
    const th = (key, label, cls) => `<th class="${cls || ""} th-sort" aria-sort="none"><button type="button" class="sort-btn" data-sort="${key}">${label} <span class="sort-arrow">\u25bc</span></button></th>`;
    return `<article class="card col-12 reveal" style="--i:8">
      <div class="card-head"><div><p class="card-kicker">Catalogue explorer</p><h3 class="card-title">All products, one table.</h3></div><span class="table-count" id="productsShown"></span></div>
      <div class="table-tools">
        <div class="chip-row" role="group" aria-label="Filter products by category">${chips}</div>
        <label class="search-box">${SEARCH_ICON}<span class="sr-only">Search products</span><input id="productSearch" type="search" placeholder="Search products\u2026" autocomplete="off" value="${esc(state.productFilter.search)}"></label>
      </div>
      <div class="products-table-wrap">
        <table class="data-table products-table" id="productsTable"><thead><tr>
          ${th("name", "Product")}${th("category", "Category")}${th("units", "Units", "num")}${th("revenue", "Revenue", "num")}${th("profit", "Gross profit", "num")}${th("margin", "Margin", "num")}${th("growth", "YoY growth", "num")}${th("share", "Revenue share")}
        </tr></thead><tbody id="productsTbody"></tbody></table>
      </div>
      <div class="product-table-foot"><span id="productsCount"></span><span>Click a column heading to sort \u00b7 margin = gross profit \u00f7 net revenue</span><span class="table-hint">Swipe the table sideways to see every column \u2192</span></div>
    </article>`;
  }

  function updateProductCategoryUI() {
    const active = state.productFilter.category;
    qsa(".chip[data-category]", viewEl).forEach((btn) => {
      const on = btn.dataset.category === active;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    qsa(".scatter-key[data-category]", viewEl).forEach((btn) => {
      const val = btn.dataset.category;
      btn.classList.toggle("is-dim", active !== "All" && active !== val);
      btn.classList.toggle("is-active", active === val);
      btn.setAttribute("aria-pressed", String(active === val));
    });
  }

  function updateSortIndicators() {
    const f = state.productFilter;
    qsa(".sort-btn", viewEl).forEach((btn) => {
      const sorted = btn.dataset.sort === f.key;
      btn.classList.toggle("is-sorted", sorted);
      const arrow = btn.querySelector(".sort-arrow");
      if (arrow) arrow.textContent = sorted ? (f.dir === "asc" ? "\u25b2" : "\u25bc") : "\u25bc";
      const cell = btn.closest("th");
      if (cell) cell.setAttribute("aria-sort", sorted ? (f.dir === "asc" ? "ascending" : "descending") : "none");
    });
  }

  function renderProductsRows() {
    if (state.view !== "products" || !state.data) return;
    const tbody = document.getElementById("productsTbody");
    if (!tbody) return;
    const f = state.productFilter;
    const query = f.search.trim().toLowerCase();
    let rows = state.data.products.filter((p) => {
      if (f.category !== "All" && p.category !== f.category) return false;
      if (query && !(p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query) || p.product_id.toLowerCase().includes(query))) return false;
      return true;
    });
    const dir = f.dir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      if (f.key === "name" || f.key === "category") return String(a[f.key]).localeCompare(String(b[f.key])) * dir;
      const av = a[f.key], bv = b[f.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return (av - bv) * dir;
    });
    if (!rows.length) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="8">No products match this search. Try another category or clear the search box.</td></tr>';
    } else {
      tbody.innerHTML = rows.map((p, i) => `<tr>
        <td><div class="cell-product"><span class="rank ${i < 3 ? "top" : ""}">${i + 1}</span><div><strong>${esc(p.name)}</strong><span class="cell-meta">${esc(p.product_id)} \u00b7 ${fmt.num(p.orders)} orders</span></div></div></td>
        <td><span class="tag"><i class="cat-dot" style="background:${catColor(p.category)}"></i>${esc(p.category)}</span></td>
        <td class="num">${fmt.num(p.units)}</td>
        <td class="num"><strong>${fmt.money(p.revenue)}</strong></td>
        <td class="num">${fmt.money(p.profit)}</td>
        <td class="num">${marginPill(p.margin)}</td>
        <td class="num">${growthInline(p.growth)}</td>
        <td><div class="share-cell"><span class="share-bar"><span style="width:${Math.max(p.share, 1.5).toFixed(1)}%;background:${catColor(p.category)}"></span></span><span class="share-num">${p.share.toFixed(1)}%</span></div></td>
      </tr>`).join("");
    }
    const shown = document.getElementById("productsShown");
    if (shown) shown.textContent = `${rows.length} / ${state.data.products.length} products`;
    const count = document.getElementById("productsCount");
    if (count) count.textContent = `Sorted by ${SORT_LABELS[f.key] || f.key} \u00b7 ${f.dir === "asc" ? "low to high" : "high to low"}`;
    updateSortIndicators();
    updateProductCategoryUI();
  }

  function drawScatter() {
    const cont = document.getElementById("productScatter");
    if (!cont || !state.data || !state.data.scatter) return;
    const all = state.data.scatter;
    if (!all.length) { cont.innerHTML = '<p class="card-sub">No product sales in this slice.</p>'; return; }
    const items = all.slice().sort((a, b) => b.units - a.units);
    const activeCat = state.productFilter.category;
    const w = Math.max(cont.clientWidth, 280);
    const h = cont.clientHeight || 400;
    const narrow = w < 520;
    const pad = { l: narrow ? 44 : 56, r: 16, t: 26, b: 46 };
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const xs = items.map((d) => d.revenue);
    const ys = items.map((d) => d.margin);
    const xRawMin = Math.min.apply(null, xs);
    const xRawMax = Math.max.apply(null, xs);
    const xLo = Math.max(xRawMin * 0.86, 1);
    const xHi = xRawMax * 1.08;
    const xLogLo = Math.log10(xLo);
    const xLogHi = Math.log10(xHi);
    const yMin = Math.max(0, Math.floor((Math.min.apply(null, ys) - 4) / 5) * 5);
    let yMaxV = Math.ceil((Math.max.apply(null, ys) + 4) / 5) * 5;
    if (yMaxV - yMin < 15) yMaxV = yMin + 15;
    const median = (arr) => { const s = arr.slice().sort((a, b) => a - b); const mid = Math.floor(s.length / 2); return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2; };
    const xMed = median(xs), yMed = median(ys);
    const logTicksFor = (lo, hi) => {
      const out = [];
      for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
        [1, 2, 5].forEach((m) => { const val = m * Math.pow(10, e); if (val >= lo && val <= hi) out.push(val); });
      }
      return out;
    };
    let xsTicks = logTicksFor(xLo, xHi);
    const useLog = xsTicks.length >= 3;
    let x;
    if (useLog) {
      x = (v) => pad.l + ((Math.log10(Math.max(v, 1)) - xLogLo) / (xLogHi - xLogLo)) * plotW;
    } else {
      const linearMax = niceMax(xHi);
      xsTicks = [0, linearMax / 2, linearMax];
      x = (v) => pad.l + (v / linearMax) * plotW;
    }
    const y = (v) => pad.t + plotH - ((v - yMin) / (yMaxV - yMin)) * plotH;
    const maxUnits = Math.max.apply(null, items.map((d) => d.units).concat([1]));
    const baseR = narrow ? 4.5 : 5.5;
    const rangeR = narrow ? 11 : 16;

    let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Bubble chart of net revenue versus gross margin for ${items.length} products">`;
    for (let t = 0; t <= 4; t++) {
      const val = yMin + ((yMaxV - yMin) * t) / 4;
      const yy = y(val);
      svg += `<line class="grid-line" x1="${pad.l}" y1="${yy.toFixed(2)}" x2="${w - pad.r}" y2="${yy.toFixed(2)}"/><text class="axis-label" x="${pad.l - 9}" y="${(yy + 3.5).toFixed(2)}" text-anchor="end">${val.toFixed(0)}%</text>`;
    }
    xsTicks.forEach((val) => {
      const xx = x(val);
      svg += `<line class="grid-line" x1="${xx.toFixed(2)}" y1="${pad.t}" x2="${xx.toFixed(2)}" y2="${(pad.t + plotH).toFixed(2)}"/><text class="axis-label" x="${xx.toFixed(2)}" y="${h - 26}" text-anchor="middle">${axisMoney(val)}</text>`;
    });
    svg += `<text class="axis-title" x="${pad.l + plotW / 2}" y="${h - 7}" text-anchor="middle">NET REVENUE${useLog ? " (LOG SCALE)" : ""} \u2192</text>`;
    svg += `<text class="axis-title" x="12" y="${pad.t + plotH / 2}" text-anchor="middle" transform="rotate(-90 12 ${pad.t + plotH / 2})">GROSS MARGIN \u2191</text>`;
    const xm = x(xMed), ym = y(yMed);
    svg += `<line class="quad-line" x1="${xm.toFixed(2)}" y1="${pad.t}" x2="${xm.toFixed(2)}" y2="${(pad.t + plotH).toFixed(2)}"/>`;
    svg += `<line class="quad-line" x1="${pad.l}" y1="${ym.toFixed(2)}" x2="${(w - pad.r).toFixed(2)}" y2="${ym.toFixed(2)}"/>`;
    svg += `<text class="quad-label" x="${pad.l + 6}" y="${pad.t + 13}">NICHE</text><text class="quad-label" x="${w - pad.r - 4}" y="${pad.t + 13}" text-anchor="end">STARS</text>`;
    svg += `<text class="quad-label" x="${pad.l + 6}" y="${pad.t + plotH - 7}">REVIEW</text><text class="quad-label" x="${w - pad.r - 4}" y="${pad.t + plotH - 7}" text-anchor="end">VOLUME</text>`;

    items.forEach((d, i) => {
      const px = x(d.revenue), py = y(d.margin);
      const r = baseR + Math.sqrt(d.units / maxUnits) * rangeR;
      const dim = activeCat !== "All" && d.category !== activeCat;
      svg += `<circle class="bubble ${dim ? "is-dim" : ""}" data-index="${i}" cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${r.toFixed(2)}" fill="${catColor(d.category)}" fill-opacity="0.84" stroke="#16130F" stroke-width="${activeCat === d.category ? 2.2 : 1.1}"${dim ? ' pointer-events="none"' : ""}/>`;
    });
    svg += "</svg>";
    cont.innerHTML = svg;

    qsa(".bubble", cont).forEach((el) => {
      const d = items[Number(el.dataset.index)];
      const enter = (event) => {
        showTip(`<span class="tip-sub">${esc(d.category)}</span><span class="tip-title">${esc(d.name)}</span><div class="tip-row"><span>Net revenue</span><b>${fmt.money(d.revenue)}</b></div><div class="tip-row"><span>Gross margin</span><b>${d.margin.toFixed(1)}%</b></div><div class="tip-row"><span>Units sold</span><b>${fmt.num(d.units)}</b></div><div class="tip-row"><span>Gross profit</span><b>${fmt.money(d.profit)}</b></div><div class="tip-row"><span>Revenue share</span><b>${d.share.toFixed(1)}%</b></div>`, event);
      };
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointermove", enter);
      el.addEventListener("pointerleave", hideTip);
      el.addEventListener("pointercancel", hideTip);
    });
  }

  // -------------------------------------------------------------------------
  // Insights & SQL Lab
  // -------------------------------------------------------------------------

  function renderInsights() {
    const d = state.data;
    const m = d.meta;
    const findings = d.insights;
    const first = findings[0];
    const rest = findings.slice(1);
    const total = String(findings.length).padStart(2, "0");
    const regionLabel = m.region === "All" ? "All regions" : m.region;
    const feature = `<article class="brief-feature reveal" style="--i:1">
      <div>
        <div class="brief-feature-top"><span class="brief-tag brief-tag--solid">${esc(first.tag)}</span><span class="brief-num">Finding ${esc(first.number)} / ${total}</span></div>
        <h2>${esc(first.title)}</h2>
        <p>${esc(first.body)}</p>
      </div>
      <div class="brief-feature-stat"><span class="big">${esc(first.metric)}</span><small>${esc(first.metric_label)}</small></div>
    </article>`;
    const cards = rest.map((ins, i) => `<article class="brief-card tone-${esc(ins.tone)} reveal" style="--i:${i + 2}">
      <div class="brief-card-top"><span class="brief-tag">${esc(ins.tag)}</span><span class="brief-num">${esc(ins.number)} / ${total}</span></div>
      <h3 class="brief-card-title">${esc(ins.title)}</h3>
      <p class="brief-card-body">${esc(ins.body)}</p>
      <div class="brief-card-metric"><strong>${esc(ins.metric)}</strong><small>${esc(ins.metric_label)}</small></div>
    </article>`).join("");
    const tabs = d.sql_lab.map((q, i) => `<button type="button" class="sql-tab" role="tab" id="sql-tab-${i}" aria-controls="sqlPanel" aria-selected="false" data-sql-tab="${i}"><span class="tab-num">0${i + 1}</span>${esc(q.title)}</button>`).join("");
    return heroHTML({
      eyebrow: `Decision brief \u00b7 FY ${m.year} \u00b7 ${regionLabel}`,
      title: "Signals, not <em>noise.</em>",
      sub: `${findings.length} plain-English findings from the filtered data. Each one pairs a number with a next move \u2014 built to start a decision, not end one.`,
      scopeTitle: `FY ${m.year} \u00b7 ${regionLabel}`,
      scopeNote: `${findings.length} findings \u00b7 ${d.sql_lab.length} SQL queries<br>Generated from live data`,
    })
      + feature
      + `<div class="brief-grid">${cards}</div>`
      + sectionHead("SQL Lab / Reproducible queries", "The questions behind the <em>charts.</em>", "Each query runs live against data/vantage.db. Change the year or region filter and the SQL below updates with it.")
      + `<div class="sql-shell reveal" style="--i:9"><div class="sql-tabs" id="sqlTabs" role="tablist" aria-label="SQL Lab queries">${tabs}</div><div id="sqlPanel" role="tabpanel"></div></div>`;
  }

  const SQL_TOKEN = /(--[^\n]*)|('(?:[^']|'')*')|\b(SELECT|FROM|WHERE|GROUP\s+BY|ORDER\s+BY|LIMIT|LEFT\s+JOIN|INNER\s+JOIN|JOIN|ON|AND|OR|AS|WITH|ASC|DESC|CASE|WHEN|THEN|ELSE|END|HAVING|OVER|PARTITION\s+BY|DISTINCT|NOT|IN|IS|NULL|BETWEEN|BY|UNION\s+ALL)\b|\b(\d+(?:\.\d+)?)\b/g;

  function highlightSQL(sql) {
    const source = String(sql || "");
    let out = "";
    let last = 0;
    source.replace(SQL_TOKEN, (match, comment, str, kw, num, offset) => {
      out += esc(source.slice(last, offset));
      if (comment) out += `<span class="c">${esc(comment)}</span>`;
      else if (str) out += `<span class="s">${esc(str)}</span>`;
      else if (kw) out += `<span class="k">${esc(kw)}</span>`;
      else if (num) out += `<span class="n">${esc(num)}</span>`;
      last = offset + match.length;
      return match;
    });
    return out + esc(source.slice(last));
  }

  function formatSQLValue(value, format) {
    if (value == null) return "\u2014";
    if (format === "currency") return fmt.money(value);
    if (format === "percent") return fmt.pct(value);
    if (format === "int") return fmt.num(value);
    if (format === "month") return fmt.monthFromNumber(value);
    return esc(value);
  }

  function updateSqlPanel() {
    if (state.view !== "insights" || !state.data || !state.data.sql_lab) return;
    const queries = state.data.sql_lab;
    const idx = Math.max(0, Math.min(queries.length - 1, state.sqlIndex));
    const q = queries[idx];
    qsa(".sql-tab", viewEl).forEach((tab, i) => {
      const on = i === idx;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
      tab.setAttribute("tabindex", on ? "0" : "-1");
    });
    const panel = document.getElementById("sqlPanel");
    if (!panel) return;
    let result = '<div class="sql-error">This query could not run. Check the SQL in the project folder.</div>';
    if (!q.error) {
      const head = q.columns.map((c) => { const numeric = !["text", "month", "date"].includes(c.format); return `<th class="${numeric ? "num" : ""}">${esc(c.label)}</th>`; }).join("");
      const body = q.rows.map((row) => `<tr>${q.columns.map((c) => { const numeric = !["text", "month", "date"].includes(c.format); return `<td class="${numeric ? "num" : ""}">${formatSQLValue(row[c.key], c.format)}</td>`; }).join("")}</tr>`).join("");
      result = `<div class="sql-result"><table class="data-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    }
    panel.innerHTML = `<div class="sql-grid">
      <div class="sql-code-panel">
        <div class="sql-question">${esc(q.question)}</div>
        <div class="sql-code-head"><span class="sql-file">sql \u00b7 ${esc(q.id)}.sql</span>${copyButton(q.sql, "Copy SQL")}</div>
        <pre class="sql-code"><code>${highlightSQL(q.sql)}</code></pre>
      </div>
      <div class="sql-result-panel">
        <div class="sql-result-head"><strong>Query result</strong><span>${q.rows.length} rows \u00b7 SQLite</span></div>
        ${result}
        <p class="sql-result-note">Executed live against data/vantage.db \u00b7 scope: ${esc(scopeLabel())}</p>
      </div>
    </div>`;
  }

  // -------------------------------------------------------------------------
  // Power BI pack
  // -------------------------------------------------------------------------

  const BP_HTML = `
    <div class="bp-bar"><span class="bp-brand">Vantage / Executive Pulse</span><span class="bp-pill">FY 2025 \u25be</span><span class="bp-pill">All regions \u25be</span></div>
    <div class="bp-kpis">
      <div class="bp-kpi bp-kpi--ink">Net revenue<strong>$2.95M</strong></div>
      <div class="bp-kpi bp-kpi--lime">Gross profit<strong>$891K</strong></div>
      <div class="bp-kpi bp-kpi--coral">Gross margin<strong>30.2%</strong></div>
      <div class="bp-kpi">Avg order value<strong>$729</strong></div>
    </div>
    <div class="bp-row bp-row--main">
      <div class="bp-tile"><span class="bp-label">Revenue trend \u00b7 monthly</span>
        <div class="bp-line"><svg viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="bpArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A4CFF" stop-opacity="0.28"/><stop offset="1" stop-color="#2A4CFF" stop-opacity="0"/></linearGradient></defs><path d="M0 64 C 28 60, 42 54, 62 55 S 96 44, 118 47 S 150 34, 170 36 S 204 26, 224 24 S 262 10, 300 6 L 300 80 L 0 80 Z" fill="url(#bpArea)"/><path d="M0 70 C 30 66, 50 68, 74 64 S 108 60, 130 62 S 164 54, 186 56 S 220 50, 242 52 S 274 46, 300 42" fill="none" stroke="#A79D8F" stroke-width="1.8" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><path d="M0 64 C 28 60, 42 54, 62 55 S 96 44, 118 47 S 150 34, 170 36 S 204 26, 224 24 S 262 10, 300 6" fill="none" stroke="#2A4CFF" stroke-width="2.6" vector-effect="non-scaling-stroke"/></svg></div>
      </div>
      <div class="bp-tile"><span class="bp-label">Channel mix</span><div class="bp-donut-wrap"><div class="bp-donut"></div><div class="bp-donut-legend"><span><i style="background:#FF5A36"></i>Online 51%</span><span><i style="background:#C9EF43"></i>Partner 25%</span><span><i style="background:#B9A8FF"></i>Retail 24%</span></div></div></div>
    </div>
    <div class="bp-row">
      <div class="bp-tile"><span class="bp-label">Revenue by region</span><div class="bp-bars">
        <div class="bp-bar-row"><span class="bp-bar-name">North</span><span class="bp-bar-track"><span style="width:100%;background:#2A4CFF"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">West</span><span class="bp-bar-track"><span style="width:95%;background:#2A4CFF"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">East</span><span class="bp-bar-track"><span style="width:87%;background:#2A4CFF"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">South</span><span class="bp-bar-track"><span style="width:86%;background:#2A4CFF"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">Central</span><span class="bp-bar-track"><span style="width:52%;background:#2A4CFF"></span></span></div>
      </div></div>
      <div class="bp-tile"><span class="bp-label">Category economics</span><div class="bp-bars">
        <div class="bp-bar-row"><span class="bp-bar-name">Computing</span><span class="bp-bar-track"><span style="width:100%;background:#16130F"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">Audio</span><span class="bp-bar-track"><span style="width:22%;background:#FF4D24"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">Wearables</span><span class="bp-bar-track"><span style="width:17%;background:#2A4CFF"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">Smart Home</span><span class="bp-bar-track"><span style="width:15%;background:#0E8F82"></span></span></div>
        <div class="bp-bar-row"><span class="bp-bar-name">Accessories</span><span class="bp-bar-track"><span style="width:9%;background:#FFB52E"></span></span></div>
      </div></div>
    </div>
    <div class="bp-foot"><span>&copy; 2026 Kalash Gite. All rights reserved.</span><span>Executive Pulse \u00b7 1280 \u00d7 720</span></div>`;

  const PBI_STEPS = [
    { title: "Import the theme", text: "View \u2192 Themes \u2192 Browse for themes \u2192 <code>VantageTheme.json</code>. The canvas, cards, tables, and slicers take the Editorial Ledger look." },
    { title: "Load the four CSVs", text: "Get data \u2192 Text/CSV \u2192 FactSales, DimCustomer, DimProduct, DimDate. Confirm date, whole-number, and decimal types in Power Query." },
    { title: "Relate the star", text: "FactSales[customer_id] \u2192 DimCustomer; FactSales[product_id] \u2192 DimProduct; FactSales[order_date] \u2192 DimDate. Mark DimDate as the date table." },
    { title: "Add the measure library", text: "Paste <code>DAX_Measures.dax</code> into a dedicated <code>_Measures</code> table. Start with Total Revenue, Gross Profit, and Gross Margin %." },
    { title: "Build three pages", text: "Executive Pulse, Customer Behaviour, Product Performance. The blueprint maps every visual to its fields and measures." },
    { title: "Finish and save", text: "Add the footer &copy; 2026 Kalash Gite. All rights reserved. Save the report as <code>Vantage_Sales_Intelligence.pbix</code>." },
  ];

  function fileBadge(name) {
    const ext = String(name).split(".").pop().toLowerCase();
    if (ext === "json") return { label: "JSON", cls: "pack-icon--theme" };
    if (ext === "dax") return { label: "DAX", cls: "pack-icon--dax" };
    if (ext === "csv") return { label: "CSV", cls: "pack-icon--csv" };
    if (ext === "md") return { label: "DOC", cls: "pack-icon--doc" };
    if (ext === "m") return { label: "M", cls: "pack-icon--doc" };
    return { label: "FILE", cls: "" };
  }

  function downloadLink(url, label) {
    return `<a class="pack-dl" href="${esc(url)}" download aria-label="Download ${esc(label)}">${DOWNLOAD_ICON}</a>`;
  }

  function renderPowerBI() {
    const data = state.data;
    const files = data.files;
    const byKey = {};
    files.forEach((f) => { byKey[f.key] = f; });

    const packKeys = ["theme", "dax", "blueprint", "dictionary", "date_table", "fact_sales"];
    let packRows = `<div class="pack-item"><span class="pack-icon pack-icon--zip">ZIP</span><div class="pack-info"><strong>Full pack \u00b7 everything inside</strong><small>One download. Unzip and follow the README.</small></div><div class="pack-side"><span class="pack-size">${esc(data.pack.size)}</span>${downloadLink(data.pack.url, "full Power BI pack")}</div></div>`;
    packKeys.forEach((key) => {
      const f = byKey[key];
      if (!f) return;
      const badge = fileBadge(f.name);
      packRows += `<div class="pack-item"><span class="pack-icon ${badge.cls}">${badge.label}</span><div class="pack-info"><strong>${esc(f.name)}</strong><small>${esc(f.desc)}</small></div><div class="pack-side"><span class="pack-size">${esc(f.size)}</span>${downloadLink(f.url, f.name)}</div></div>`;
    });

    const packCard = `<article class="card pack-card col-7 reveal" style="--i:1">
      <div class="card-head"><div><p class="card-kicker">The handoff</p><h3 class="card-title">What is in the pack.</h3></div></div>
      <div class="card-body"><div class="pack-list">${packRows}</div></div>
      <div class="card-foot"><span>Star schema \u00b7 theme \u00b7 18 measures \u00b7 three-page blueprint</span><a class="link-arrow" href="${esc(data.pack.url)}" download>Download full pack ${ARROW_RIGHT}</a></div>
    </article>`;

    const blueprintCard = `<article class="card blueprint-card col-5 reveal" style="--i:2">
      <div class="card-head"><div><p class="card-kicker">Power BI blueprint</p><h3 class="card-title">A ready page plan.</h3></div></div>
      <div class="card-body"><div class="blueprint-scroll"><div class="bp-canvas" role="img" aria-label="Wireframe of the Power BI Executive Pulse report page">${BP_HTML}</div></div></div>
      <div class="card-foot"><span>Page 1 of 3 \u00b7 Executive Pulse \u00b7 16:9 canvas</span></div>
    </article>`;

    const swatches = (data.palette || []).slice(0, 8).map((hex) => `<div class="swatch"><i style="background:${esc(hex)}"></i><small>${esc(hex)}</small></div>`).join("");
    const paletteCard = `<article class="card palette-card reveal" style="--i:3">
      <div class="card-head"><div><p class="card-kicker">Theme tokens</p><h3 class="card-title">Editorial Ledger, ready to import.</h3></div></div>
      <div class="card-body">
        <div class="palette-row">${swatches}</div>
        <p class="pbi-meta-line" style="margin-bottom:14px">Canvas #F4EEE2 \u00b7 Ink #16130F \u00b7 1280 \u00d7 720 \u00b7 ${fmt.num(data.rows.fact_sales)} fact rows</p>
        <div class="pbi-note">${INFO_ICON}<span><strong>No .pbix file is shipped.</strong> Power BI Desktop is a Windows-only authoring tool, so the pack gives you a clean build path instead. Save your finished report as <code>Vantage_Sales_Intelligence.pbix</code>.</span></div>
      </div>
      <div class="card-foot"><span>${files.length} files \u00b7 ${data.measures.length} measures \u00b7 4 tables</span></div>
    </article>`;

    const steps = PBI_STEPS.map((s, i) => `<div class="step"><span class="step-num">${i + 1}</span><div><strong>${s.title}</strong><p>${s.text}</p></div></div>`).join("");
    const stepsCard = `<article class="card steps-card reveal" style="--i:4">
      <div class="card-head"><div><p class="card-kicker">Build path</p><h3 class="card-title">Six steps to a boardroom-ready report.</h3></div></div>
      <div class="card-body"><div class="steps">${steps}</div></div>
    </article>`;

    const measures = data.measures.map((m) => `<div class="measure-card"><div class="measure-head"><div><strong>${esc(m.name)}</strong><small>${esc(m.description)}</small></div>${copyButton(m.code, "Copy")}</div><pre class="measure-code"><code>${esc(m.code)}</code></pre></div>`).join("");

    const groups = ["Guide", "Design", "Model", "Data"].map((group) => {
      const list = files.filter((f) => f.group === group);
      if (!list.length) return "";
      const items = list.map((f) => { const badge = fileBadge(f.name); return `<div class="file-item"><span class="pack-icon ${badge.cls}">${badge.label}</span><div class="file-info"><strong>${esc(f.name)}</strong><small>${esc(f.desc)}</small></div><div class="pack-side"><span class="pack-size">${esc(f.size)}</span>${downloadLink(f.url, f.name)}</div></div>`; }).join("");
      return `<div class="file-group"><div class="file-group-title"><span>${esc(group)}</span><span>${list.length} ${list.length === 1 ? "file" : "files"}</span></div><div class="file-list">${items}</div></div>`;
    }).join("");

    return heroHTML({
      eyebrow: "Power BI pack \u00b7 Analyst handoff",
      title: "From browser to <em>boardroom.</em>",
      sub: "Everything needed to rebuild this story in Power BI Desktop: a clean star schema, an importable theme, a DAX measure library, and a page-by-page blueprint.",
      scopeTitle: `${files.length} files \u00b7 ${data.measures.length} measures`,
      scopeNote: "Power BI Desktop<br>Build guide included",
      actions: `<div class="pbi-hero-actions"><a class="btn btn-primary" href="${esc(data.pack.url)}" download>${DOWNLOAD_ICON} Download full pack <span style="font-family:var(--font-mono);font-size:9px;font-weight:500;opacity:.75">${esc(data.pack.size)}</span></a></div>`,
    })
      + `<div class="grid">${packCard}${blueprintCard}</div>`
      + sectionHead("01 / Theme & build", "Set the canvas in <em>minutes.</em>", "Import the theme, load four CSVs, set three relationships, then add the measure library.")
      + `<div class="pbi-section-grid">${paletteCard}${stepsCard}</div>`
      + sectionHead("02 / Measure library", "Eighteen measures. <em>Zero guesswork.</em>", "Paste-ready DAX for revenue, profit, growth, customer quality, and targets.")
      + `<div class="measure-grid">${measures}</div>`
      + sectionHead("03 / Files", "Take what you <em>need.</em>", "Individual downloads for the theme, measure library, guides, and Power BI-ready CSVs.")
      + `<div class="file-groups">${groups}</div>`;
  }

  // -------------------------------------------------------------------------
  // Render dispatch & events
  // -------------------------------------------------------------------------

  function redrawCharts() {
    if (!state.data) return;
    if (state.view === "overview") { drawTrend(); drawDonut(); }
    else if (state.view === "products") { drawScatter(); }
  }

  function renderCurrent() {
    let html = "";
    if (state.view === "overview") html = renderOverview();
    else if (state.view === "customers") html = renderCustomers();
    else if (state.view === "products") html = renderProducts();
    else if (state.view === "insights") html = renderInsights();
    else html = renderPowerBI();
    hideTip();
    viewEl.innerHTML = html;
    if (state.view === "insights") updateSqlPanel();
    requestAnimationFrame(() => {
      if (state.view === "products") renderProductsRows();
      redrawCharts();
    });
  }

  function setProductCategory(value) {
    if (state.view !== "products") return;
    state.productFilter.category = value;
    hideTip();
    renderProductsRows();
    drawScatter();
  }

  function bindGlobalEvents() {
    window.addEventListener("hashchange", () => {
      const next = getViewFromHash();
      if (next === state.view) return;
      state.view = next;
      hideTip();
      loadView({ scrollTop: true });
    });

    yearSelect.addEventListener("change", () => {
      state.year = Number(yearSelect.value);
      hideTip();
      loadView({ scrollTop: true });
    });

    regionSelect.addEventListener("change", () => {
      state.region = regionSelect.value;
      hideTip();
      loadView({ scrollTop: true });
    });

    window.addEventListener("resize", debounce(() => { hideTip(); redrawCharts(); }, 160));
    window.addEventListener("scroll", hideTip, { passive: true });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") hideTip(); });

    document.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-copy]");
      if (!btn) return;
      copyText(btn.dataset.copy || "");
      const label = btn.querySelector("span");
      if (label) {
        const old = label.textContent;
        label.textContent = "Copied";
        setTimeout(() => { label.textContent = old; }, 1300);
      }
    });

    viewEl.addEventListener("click", (event) => {
      const trendBtn = event.target.closest("[data-trend]");
      if (trendBtn && state.data && state.data.trend) {
        state.trendMode = trendBtn.dataset.trend === "quarterly" ? "quarterly" : "monthly";
        qsa("[data-trend]", viewEl).forEach((btn) => {
          const on = btn === trendBtn;
          btn.classList.toggle("is-active", on);
          btn.setAttribute("aria-pressed", String(on));
        });
        hideTip();
        drawTrend();
        return;
      }

      const catBtn = event.target.closest("[data-category]");
      if (catBtn && state.view === "products") {
        setProductCategory(catBtn.dataset.category);
        return;
      }

      const sortBtn = event.target.closest(".sort-btn");
      if (sortBtn && state.view === "products") {
        const f = state.productFilter;
        const key = sortBtn.dataset.sort;
        if (f.key === key) f.dir = f.dir === "asc" ? "desc" : "asc";
        else {
          f.key = key;
          f.dir = key === "name" || key === "category" ? "asc" : "desc";
        }
        renderProductsRows();
        return;
      }

      const sqlTab = event.target.closest("[data-sql-tab]");
      if (sqlTab && state.view === "insights") {
        state.sqlIndex = Number(sqlTab.dataset.sqlTab) || 0;
        updateSqlPanel();
        return;
      }

      const retry = event.target.closest("[data-retry]");
      if (retry) {
        if (!state.meta) { window.location.reload(); return; }
        state.cache.delete(cacheKey());
        loadView({ scrollTop: false });
      }
    });

    viewEl.addEventListener("input", (event) => {
      if (state.view === "products" && event.target && event.target.id === "productSearch") {
        state.productFilter.search = event.target.value;
        renderProductsRows();
      }
    });
  }

  init();
})();
