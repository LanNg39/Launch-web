/**
 * Công cụ đánh giá sơ bộ tính khả thi dự án đầu tư — Hanoi-BNP
 *
 * Toàn bộ phép tính chạy NGAY TRÊN TRÌNH DUYỆT của người dùng.
 * Không có dữ liệu nào được gửi lên máy chủ.
 *
 * Các chỉ số tính ra:
 *   NPV        — Giá trị hiện tại thuần của dòng tiền dự án
 *   IRR        — Tỷ suất hoàn vốn nội bộ của dự án (trước cơ cấu vốn vay)
 *   Equity IRR — Tỷ suất hoàn vốn nội bộ trên phần vốn chủ sở hữu
 *   Payback    — Thời gian hoàn vốn (theo dòng tiền chiết khấu)
 *   DSCR       — Hệ số khả năng trả nợ, lấy giá trị THẤP NHẤT trong kỳ vay
 *   Margin     — Biên lợi nhuận hoạt động năm đầu vận hành
 */
(function () {
  "use strict";

  /* ---------- Các hàm tài chính cơ bản ---------- */

  function npv(rate, flows) {
    var total = 0;
    for (var i = 0; i < flows.length; i++) total += flows[i] / Math.pow(1 + rate, i);
    return total;
  }

  /**
   * IRR bằng phương pháp chia đôi (bisection).
   * Ổn định hơn Newton-Raphson: luôn hội tụ nếu có nghiệm đổi dấu,
   * và không "văng" ra vô cực khi dòng tiền xấu.
   * Trả về null khi dòng tiền không có nghiệm trong khoảng khảo sát
   * (ví dụ dự án lỗ toàn bộ vòng đời) — khi đó giao diện hiển thị "—".
   */
  function irr(flows) {
    var lo = -0.9,
      hi = 3.0;
    var fLo = npv(lo, flows),
      fHi = npv(hi, flows);
    if (isNaN(fLo) || isNaN(fHi) || fLo * fHi > 0) return null;
    for (var i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      var fMid = npv(mid, flows);
      if (Math.abs(fMid) < 1e-9) return mid;
      if (fLo * fMid < 0) {
        hi = mid;
        fHi = fMid;
      } else {
        lo = mid;
        fLo = fMid;
      }
    }
    return (lo + hi) / 2;
  }

  /** Thời gian hoàn vốn theo dòng tiền đã chiết khấu; nội suy trong năm */
  function discountedPayback(rate, flows) {
    var cum = 0;
    for (var i = 0; i < flows.length; i++) {
      var pv = flows[i] / Math.pow(1 + rate, i);
      var prev = cum;
      cum += pv;
      if (prev < 0 && cum >= 0) return i - 1 + (pv !== 0 ? -prev / pv : 0);
    }
    return null;
  }

  /** Trả nợ đều hàng kỳ (annuity) */
  function annuity(principal, rate, years) {
    if (years <= 0) return 0;
    if (rate === 0) return principal / years;
    return (principal * rate) / (1 - Math.pow(1 + rate, -years));
  }

  /* ---------- Mô hình dự án ---------- */

  function buildModel(v) {
    var buildYears = Math.max(1, Math.round(v.buildYears));
    var opYears = Math.max(1, Math.round(v.opYears));
    var tenor = Math.max(1, Math.round(v.tenor));

    var debt = v.capex * (v.debtShare / 100);
    var equity = v.capex - debt;
    var capexPerYear = v.capex / buildYears;
    var debtService = annuity(debt, v.interest / 100, tenor);

    // Khấu hao đều trong thời gian vận hành (dùng cho tính thuế)
    var depreciation = v.capex / opYears;

    var projectFlows = [];   // dòng tiền dự án, trước vay nợ, sau thuế
    var equityFlows = [];    // dòng tiền về vốn chủ sở hữu
    var years = [];
    var dscrValues = [];
    var debtBalance = debt;

    // --- Giai đoạn xây dựng ---
    for (var b = 0; b < buildYears; b++) {
      projectFlows.push(-capexPerYear);
      equityFlows.push(-(capexPerYear * (equity / v.capex)));
      years.push({ label: "X" + (b + 1), value: -capexPerYear, phase: "build" });
    }

    // --- Giai đoạn vận hành ---
    for (var y = 1; y <= opYears; y++) {
      var g = Math.pow(1 + v.growth / 100, y - 1);
      var revenue = v.revenue * g;
      var opex = v.opex * g;
      var ebitda = revenue - opex;

      var dep = y <= opYears ? depreciation : 0;
      var interestPaid = debtBalance > 0 ? debtBalance * (v.interest / 100) : 0;

      // Thuế tính trên lợi nhuận dự án (không trừ lãi vay) cho dòng tiền dự án
      var taxableProject = Math.max(0, ebitda - dep);
      var taxProject = taxableProject * (v.tax / 100);
      var projectCF = ebitda - taxProject;

      // Thuế cho dòng tiền vốn chủ có trừ lãi vay (lá chắn thuế)
      var taxableEquity = Math.max(0, ebitda - dep - interestPaid);
      var taxEquity = taxableEquity * (v.tax / 100);

      var principalPaid = 0;
      var actualDebtService = 0;
      if (y <= tenor && debtBalance > 0.0001) {
        actualDebtService = Math.min(debtService, debtBalance + interestPaid);
        principalPaid = actualDebtService - interestPaid;
        if (principalPaid < 0) principalPaid = 0;
        debtBalance = Math.max(0, debtBalance - principalPaid);
        // CFADS = dòng tiền khả dụng để trả nợ (sau thuế, trước nợ)
        var cfads = ebitda - taxEquity;
        dscrValues.push(actualDebtService > 0 ? cfads / actualDebtService : null);
      }

      var equityCF = ebitda - taxEquity - actualDebtService;

      // Giá trị còn lại ở năm cuối
      if (y === opYears) {
        var terminal = v.capex * (v.terminal / 100);
        projectCF += terminal;
        equityCF += terminal - debtBalance; // trả hết nợ còn lại khi thoái vốn
      }

      projectFlows.push(projectCF);
      equityFlows.push(equityCF);
      years.push({ label: "N" + y, value: projectCF, phase: "operate" });
    }

    var rate = v.discount / 100;
    var validDscr = dscrValues.filter(function (d) {
      return d !== null && isFinite(d);
    });

    var firstYearRevenue = v.revenue;
    var firstYearOpex = v.opex;

    return {
      npv: npv(rate, projectFlows),
      irr: irr(projectFlows),
      equityIrr: irr(equityFlows),
      payback: discountedPayback(rate, projectFlows),
      minDscr: validDscr.length ? Math.min.apply(null, validDscr) : null,
      margin: firstYearRevenue > 0 ? (firstYearRevenue - firstYearOpex) / firstYearRevenue : null,
      equity: equity,
      debt: debt,
      years: years,
      buildYears: buildYears,
    };
  }

  /* ---------- Hiển thị ---------- */

  function fmtMoney(x, unit) {
    if (x === null || !isFinite(x)) return "—";
    var abs = Math.abs(x);
    var digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
    return x.toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }) + " " + unit;
  }

  function fmtPct(x) {
    if (x === null || !isFinite(x)) return "—";
    return (x * 100).toFixed(1) + "%";
  }

  function ready() {
    var form = document.querySelector("[data-calculator]");
    if (!form) return;

    var results = document.querySelector("[data-calc-results]");
    var cfg = window.HBNP_CALC || {};
    var unit = cfg.unit || "";

    function read(id) {
      var el = document.getElementById(id);
      var n = el ? parseFloat(el.value) : NaN;
      return isFinite(n) ? n : 0;
    }

    function setMetric(key, text, note, tone) {
      var el = document.querySelector('[data-metric="' + key + '"]');
      var noteEl = document.querySelector('[data-note="' + key + '"]');
      if (el) el.textContent = text;
      if (noteEl) {
        noteEl.textContent = note || "";
        noteEl.setAttribute("data-tone", tone || "neutral");
      }
    }

    function drawChart(model) {
      var wrap = document.querySelector("[data-calc-chart]");
      if (!wrap) return;
      var vals = model.years.map(function (y) {
        return y.value;
      });
      var max = Math.max.apply(null, vals.map(Math.abs));
      if (!isFinite(max) || max === 0) max = 1;

      wrap.innerHTML = model.years
        .map(function (y) {
          var h = Math.max(2, (Math.abs(y.value) / max) * 100);
          var cls = y.value >= 0 ? "pos" : "neg";
          var title = y.label + ": " + fmtMoney(y.value, unit);
          return (
            '<span class="calc-bar-slot" title="' + title + '">' +
            '<span class="calc-bar calc-bar-' + cls + '" style="height:' + h + '%"></span>' +
            '<span class="calc-bar-label">' + y.label + "</span>" +
            "</span>"
          );
        })
        .join("");
    }

    function verdict(model, v) {
      var checks = [];
      checks.push(model.npv > 0);
      checks.push(model.irr !== null && model.irr > v.discount / 100);
      checks.push(model.minDscr === null || model.minDscr >= 1.2);

      var passed = checks.filter(Boolean).length;
      var badge = document.querySelector("[data-calc-badge]");
      var text = document.querySelector("[data-calc-verdict-text]");
      var box = document.querySelector("[data-calc-verdict]");
      var key = passed === 3 ? "strong" : passed === 2 ? "review" : "weak";
      var v2 = (cfg.verdicts || {})[key] || { label: "", text: "" };
      if (badge) badge.textContent = v2.label;
      if (text) text.textContent = v2.text;
      if (box) box.setAttribute("data-level", key);
    }

    /** Trả về danh sách ô còn trống (bắt buộc phải điền) */
    function emptyFields() {
      var ids = ["capex","buildYears","opYears","revenue","growth","opex",
                 "debtShare","interest","tenor","discount","tax","terminal"];
      return ids.filter(function (id) {
        var el = document.getElementById(id);
        return !el || el.value.trim() === "";
      });
    }

    function calculate() {
      // Ô nhập giờ để trống mặc định -> phải kiểm tra trước khi tính,
      // nếu không mọi ô trống sẽ bị coi là 0 và cho ra kết quả vô nghĩa.
      var missing = emptyFields();
      var errBox = document.querySelector("[data-calc-error]");
      document.querySelectorAll("[data-calc-input]").forEach(function (el) {
        el.removeAttribute("data-invalid");
      });
      if (missing.length) {
        missing.forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.setAttribute("data-invalid", "true");
        });
        if (errBox) errBox.hidden = false;
        var first = document.getElementById(missing[0]);
        if (first) { first.focus(); first.scrollIntoView({ behavior: "smooth", block: "center" }); }
        if (results) results.hidden = true;
        return;
      }
      if (errBox) errBox.hidden = true;

      var v = {
        capex: read("capex"),
        buildYears: read("buildYears"),
        opYears: read("opYears"),
        revenue: read("revenue"),
        growth: read("growth"),
        opex: read("opex"),
        debtShare: read("debtShare"),
        interest: read("interest"),
        tenor: read("tenor"),
        discount: read("discount"),
        tax: read("tax"),
        terminal: read("terminal"),
      };
      if (v.capex <= 0) {
        var el = document.getElementById("capex");
        if (el) { el.setAttribute("data-invalid", "true"); el.focus(); }
        if (errBox) errBox.hidden = false;
        return;
      }

      var m = buildModel(v);
      var L = cfg.notes || {};

      setMetric(
        "npv",
        fmtMoney(m.npv, unit),
        m.npv > 0 ? L.npvGood : L.npvBad,
        m.npv > 0 ? "good" : "bad"
      );
      setMetric(
        "irr",
        fmtPct(m.irr),
        m.irr !== null && m.irr > v.discount / 100 ? L.irrGood : L.irrBad,
        m.irr !== null && m.irr > v.discount / 100 ? "good" : "bad"
      );
      setMetric(
        "equityIrr",
        fmtPct(m.equityIrr),
        m.equityIrr !== null && m.equityIrr > v.discount / 100 ? L.equityGood : L.equityBad,
        m.equityIrr !== null && m.equityIrr > v.discount / 100 ? "good" : "bad"
      );
      setMetric(
        "payback",
        m.payback === null ? "—" : m.payback.toFixed(1) + " " + (cfg.unitYear || ""),
        m.payback === null ? L.paybackNone : "",
        m.payback === null ? "bad" : "neutral"
      );
      setMetric(
        "dscr",
        m.minDscr === null ? "—" : m.minDscr.toFixed(2) + "x",
        m.minDscr === null ? L.dscrNone : m.minDscr >= 1.2 ? L.dscrGood : L.dscrBad,
        m.minDscr === null ? "neutral" : m.minDscr >= 1.2 ? "good" : "bad"
      );
      setMetric(
        "margin",
        fmtPct(m.margin),
        m.margin !== null && m.margin >= 0.3 ? L.marginGood : L.marginBad,
        m.margin !== null && m.margin >= 0.3 ? "good" : "bad"
      );

      drawChart(m);
      verdict(m, v);

      if (results) {
        results.hidden = false;
        results.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      calculate();
    });

    var resetBtn = form.querySelector("[data-calc-reset]");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (results) results.hidden = true;
        var errBox = document.querySelector("[data-calc-error]");
        if (errBox) errBox.hidden = true;
        document.querySelectorAll("[data-calc-input]").forEach(function (el) {
          el.removeAttribute("data-invalid");
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ready);
  } else {
    ready();
  }
})();
