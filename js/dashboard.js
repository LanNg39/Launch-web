/**
 * Dashboard DEMO — Hanoi-BNP
 *
 * QUAN TRỌNG: toàn bộ số liệu ở đây là DỮ LIỆU MÔ PHỎNG, sinh ra bằng công
 * thức trong chính file này. Không có bất kỳ dữ liệu thật nào của khách hàng.
 * Mục đích: trình bày năng lực phân tích & trực quan hoá dữ liệu của Hanoi-BNP.
 *
 * Người xem chỉ được XEM và TƯƠNG TÁC (lọc, rê chuột xem chi tiết).
 * Không có chức năng sửa dữ liệu, không tải được dữ liệu nguồn.
 *
 * Bảng màu đã được kiểm định bằng công cụ validate_palette:
 *   sáng: #2a6cb8 #a9822f #12876a #7a4fa3
 *   tối : #4a8ed6 #b4842a #1a9b78 #9280e0
 * (đạt toàn bộ 5 tiêu chí: dải sáng, độ bão hoà, phân biệt mù màu,
 *  phân biệt mắt thường, và tương phản với nền)
 */
(function () {
  "use strict";

  var L = {};                // nhãn chữ, nạp từ window.HBNP_DASH
  var state = { year: "2026", segment: "all" };

  /* ---------- Sinh dữ liệu mô phỏng (có thể lặp lại, không ngẫu nhiên) ---------- */

  /** Bộ sinh số giả ngẫu nhiên có hạt giống — cùng đầu vào luôn cho cùng kết quả */
  function seeded(seed) {
    var s = seed;
    return function () {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    };
  }

  var SEGMENTS = ["all", "a", "b", "c"];

  function buildData(year, segment) {
    var seed = Number(year) * 31 + (SEGMENTS.indexOf(segment) + 1) * 7919;
    var rnd = seeded(seed);
    var scale = segment === "all" ? 1 : segment === "a" ? 0.46 : segment === "b" ? 0.34 : 0.2;
    var growth = year === "2026" ? 1.18 : year === "2025" ? 1.0 : 0.86;

    var months = [];
    for (var i = 0; i < 12; i++) {
      // mùa vụ: quý 4 cao hơn, quý 1 thấp hơn
      var season = 1 + 0.18 * Math.sin(((i - 2) / 12) * Math.PI * 2);
      var noise = 0.92 + rnd() * 0.16;
      var revenue = 42 * scale * growth * season * noise;
      var cost = revenue * (0.62 + rnd() * 0.08);
      months.push({
        label: L.months[i],
        revenue: revenue,
        cost: cost,
        profit: revenue - cost,
        margin: (revenue - cost) / revenue,
      });
    }

    // Cơ cấu chi phí — 4 nhóm, tổng khớp với tổng chi phí
    var totalCost = months.reduce(function (a, m) { return a + m.cost; }, 0);
    var weights = [0.41, 0.27, 0.19, 0.13];
    var costBreak = L.costCats.map(function (name, i) {
      return { name: name, value: totalCost * weights[i] };
    });

    var totalRev = months.reduce(function (a, m) { return a + m.revenue; }, 0);
    return {
      months: months,
      costBreak: costBreak,
      totals: {
        revenue: totalRev,
        cost: totalCost,
        profit: totalRev - totalCost,
        margin: (totalRev - totalCost) / totalRev,
      },
    };
  }

  /* ---------- Tiện ích ---------- */

  function fmt(n, digits) {
    return n.toLocaleString("vi-VN", {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits || 0,
    });
  }
  function fmtPct(x) { return (x * 100).toFixed(1) + "%"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- Vẽ biểu đồ bằng SVG ---------- */

  /**
   * Biểu đồ cột nhóm: Doanh thu vs Chi phí theo tháng.
   * Cả 2 chuỗi CÙNG đơn vị (tỷ đồng) nên dùng CHUNG một trục — không bao giờ
   * dùng 2 trục y khác thang đo trên cùng một biểu đồ.
   */
  function barChart(el, months) {
    var W = 760, H = 300, padL = 46, padR = 12, padT = 14, padB = 34;
    var iw = W - padL - padR, ih = H - padT - padB;
    var max = Math.max.apply(null, months.map(function (m) { return Math.max(m.revenue, m.cost); }));
    var step = niceStep(max);
    var top = Math.ceil(max / step) * step;
    var bw = iw / months.length;
    var barW = Math.min(13, (bw - 8) / 2);

    var grid = "";
    for (var g = 0; g <= top; g += step) {
      var y = padT + ih - (g / top) * ih;
      grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" class="dash-grid"/>' +
              '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" class="dash-axis" text-anchor="end">' + g + "</text>";
    }

    var bars = months.map(function (m, i) {
      var cx = padL + bw * i + bw / 2;
      var hR = (m.revenue / top) * ih, hC = (m.cost / top) * ih;
      // khe hở 2px giữa 2 cột cạnh nhau (spacer theo chuẩn mark spec)
      var x1 = cx - barW - 1, x2 = cx + 1;
      return (
        '<g class="dash-bargroup" data-i="' + i + '">' +
        '<rect class="dash-hit" x="' + (padL + bw * i) + '" y="' + padT + '" width="' + bw + '" height="' + ih + '"/>' +
        '<rect class="dash-bar dash-s1" x="' + x1 + '" y="' + (padT + ih - hR) + '" width="' + barW + '" height="' + hR + '" rx="3"/>' +
        '<rect class="dash-bar dash-s2" x="' + x2 + '" y="' + (padT + ih - hC) + '" width="' + barW + '" height="' + hC + '" rx="3"/>' +
        "</g>"
      );
    }).join("");

    var labels = months.map(function (m, i) {
      return '<text x="' + (padL + bw * i + bw / 2) + '" y="' + (H - 12) + '" class="dash-axis" text-anchor="middle">' + esc(m.label) + "</text>";
    }).join("");

    el.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" class="dash-svg" role="img" aria-label="' + esc(L.charts.monthly) + '">' +
      grid + bars + labels +
      '<line x1="' + padL + '" y1="' + (padT + ih) + '" x2="' + (W - padR) + '" y2="' + (padT + ih) + '" class="dash-axisline"/>' +
      "</svg>";

    attachTooltip(el, months, function (m) {
      return "<strong>" + esc(m.label) + "</strong>" +
        '<span><i class="dash-sw dash-s1"></i>' + esc(L.series.revenue) + ": " + fmt(m.revenue, 1) + " " + esc(L.unit) + "</span>" +
        '<span><i class="dash-sw dash-s2"></i>' + esc(L.series.cost) + ": " + fmt(m.cost, 1) + " " + esc(L.unit) + "</span>" +
        "<span>" + esc(L.series.margin) + ": " + fmtPct(m.margin) + "</span>";
    });
  }

  /** Biểu đồ đường: biên lợi nhuận theo tháng */
  function lineChart(el, months) {
    var W = 760, H = 240, padL = 46, padR = 12, padT = 14, padB = 34;
    var iw = W - padL - padR, ih = H - padT - padB;
    var vals = months.map(function (m) { return m.margin; });
    var lo = Math.max(0, Math.min.apply(null, vals) - 0.06);
    var hi = Math.min(1, Math.max.apply(null, vals) + 0.06);
    var x = function (i) { return padL + (iw / (months.length - 1)) * i; };
    var y = function (v) { return padT + ih - ((v - lo) / (hi - lo)) * ih; };

    var grid = "";
    for (var k = 0; k <= 4; k++) {
      var v = lo + ((hi - lo) / 4) * k;
      var yy = y(v);
      grid += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '" class="dash-grid"/>' +
              '<text x="' + (padL - 8) + '" y="' + (yy + 4) + '" class="dash-axis" text-anchor="end">' + (v * 100).toFixed(0) + "%</text>";
    }

    var d = months.map(function (m, i) { return (i ? "L" : "M") + x(i) + " " + y(m.margin); }).join(" ");
    var dots = months.map(function (m, i) {
      return '<circle class="dash-dot dash-s3" cx="' + x(i) + '" cy="' + y(m.margin) + '" r="4.5"/>';
    }).join("");
    var hits = months.map(function (m, i) {
      return '<rect class="dash-hit" data-i="' + i + '" x="' + (x(i) - iw / months.length / 2) + '" y="' + padT + '" width="' + (iw / months.length) + '" height="' + ih + '"/>';
    }).join("");
    var labels = months.map(function (m, i) {
      return '<text x="' + x(i) + '" y="' + (H - 12) + '" class="dash-axis" text-anchor="middle">' + esc(m.label) + "</text>";
    }).join("");

    el.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" class="dash-svg" role="img" aria-label="' + esc(L.charts.margin) + '">' +
      grid + '<path class="dash-line dash-s3" d="' + d + '"/>' + dots + hits + labels + "</svg>";

    attachTooltip(el, months, function (m) {
      return "<strong>" + esc(m.label) + "</strong><span>" + esc(L.series.margin) + ": " + fmtPct(m.margin) + "</span>";
    });
  }

  /** Biểu đồ thanh ngang: cơ cấu chi phí */
  function breakdownChart(el, items) {
    var total = items.reduce(function (a, b) { return a + b.value; }, 0);
    var max = Math.max.apply(null, items.map(function (i) { return i.value; }));
    el.innerHTML = items.map(function (it, i) {
      var pct = it.value / total;
      return (
        '<div class="dash-hbar" data-i="' + i + '">' +
        '<div class="dash-hbar-head"><span>' + esc(it.name) + "</span><span>" + fmtPct(pct) + "</span></div>" +
        '<div class="dash-hbar-track"><div class="dash-hbar-fill dash-s' + ((i % 4) + 1) + '" style="width:' + (it.value / max) * 100 + '%"></div></div>' +
        '<div class="dash-hbar-val">' + fmt(it.value, 0) + " " + esc(L.unit) + "</div>" +
        "</div>"
      );
    }).join("");
  }

  /** Bảng số liệu — cũng là "table view" phục vụ người dùng trình đọc màn hình */
  function table(el, months) {
    var rows = months.map(function (m) {
      return "<tr><td>" + esc(m.label) + "</td><td>" + fmt(m.revenue, 1) + "</td><td>" + fmt(m.cost, 1) +
             "</td><td>" + fmt(m.profit, 1) + "</td><td>" + fmtPct(m.margin) + "</td></tr>";
    }).join("");
    el.innerHTML =
      "<table><caption>" + esc(L.charts.table) + "</caption><thead><tr>" +
      "<th>" + esc(L.tableHead.month) + "</th><th>" + esc(L.series.revenue) + "</th><th>" + esc(L.series.cost) +
      "</th><th>" + esc(L.series.profit) + "</th><th>" + esc(L.series.margin) + "</th>" +
      "</tr></thead><tbody>" + rows + "</tbody></table>";
  }

  function niceStep(max) {
    var raw = max / 4;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag;
    return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * mag;
  }

  /* ---------- Lớp chú giải khi rê chuột ---------- */

  function attachTooltip(el, months, render) {
    var tip = el.parentElement.querySelector(".dash-tip");
    if (!tip) return;
    var hits = el.querySelectorAll(".dash-hit, .dash-bargroup");
    hits.forEach(function (h) {
      var show = function (e) {
        var i = Number(h.getAttribute("data-i"));
        if (!isFinite(i)) return;
        tip.innerHTML = render(months[i]);
        tip.hidden = false;
        var box = el.getBoundingClientRect();
        var px = (e.clientX || box.left + box.width / 2) - box.left;
        tip.style.left = Math.min(Math.max(px, 90), box.width - 90) + "px";
      };
      h.addEventListener("mouseenter", show);
      h.addEventListener("mousemove", show);
      h.addEventListener("mouseleave", function () { tip.hidden = true; });
    });
    el.addEventListener("mouseleave", function () { tip.hidden = true; });
  }

  /* ---------- Vẽ lại toàn bộ ---------- */

  function render() {
    var d = buildData(state.year, state.segment);

    var kpis = [
      { label: L.kpi.revenue, value: fmt(d.totals.revenue, 0) + " " + L.unit, cls: "dash-s1" },
      { label: L.kpi.cost, value: fmt(d.totals.cost, 0) + " " + L.unit, cls: "dash-s2" },
      { label: L.kpi.profit, value: fmt(d.totals.profit, 0) + " " + L.unit, cls: "dash-s3" },
      { label: L.kpi.margin, value: fmtPct(d.totals.margin), cls: "dash-s4" },
    ];
    var kpiEl = document.querySelector("[data-dash-kpis]");
    if (kpiEl) {
      kpiEl.innerHTML = kpis.map(function (k) {
        return '<div class="dash-kpi"><span class="dash-kpi-label"><i class="dash-sw ' + k.cls + '"></i>' +
               esc(k.label) + '</span><span class="dash-kpi-value">' + k.value + "</span></div>";
      }).join("");
    }

    var b = document.querySelector("[data-dash-bars]");
    if (b) barChart(b, d.months);
    var l = document.querySelector("[data-dash-line]");
    if (l) lineChart(l, d.months);
    var c = document.querySelector("[data-dash-break]");
    if (c) breakdownChart(c, d.costBreak);
    var t = document.querySelector("[data-dash-table]");
    if (t) table(t, d.months);
  }

  function ready() {
    var root = document.querySelector("[data-dashboard]");
    if (!root) return;
    L = window.HBNP_DASH || {};
    if (!L.months) return;

    root.querySelectorAll("[data-dash-filter]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        state[sel.getAttribute("data-dash-filter")] = sel.value;
        render();
      });
    });

    var tableToggle = root.querySelector("[data-dash-table-toggle]");
    var tableWrap = root.querySelector("[data-dash-table-wrap]");
    if (tableToggle && tableWrap) {
      tableToggle.addEventListener("click", function () {
        var open = tableWrap.hasAttribute("hidden");
        if (open) tableWrap.removeAttribute("hidden");
        else tableWrap.setAttribute("hidden", "");
        tableToggle.setAttribute("aria-expanded", open ? "true" : "false");
        tableToggle.textContent = open ? L.hideTable : L.showTable;
      });
    }

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
