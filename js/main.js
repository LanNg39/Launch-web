(function () {
  "use strict";

  /* Arm scroll-reveal only once this script is confirmed running (see
     styles.css: html.js-ready [data-reveal]). Content stays visible by
     default otherwise — a slow or blocked script must never hide content. */
  document.documentElement.classList.add("js-ready");

  /* ---------------- Theme (light/dark) ---------------- */
  var THEME_KEY = "hbnp-theme";
  var root = document.documentElement;

  function applyTheme(theme) {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.setAttribute("data-theme", "light");
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0a1120" : "#1d4f8a");
  }

  function getStoredTheme() {
    try {
      return window.localStorage.getItem(THEME_KEY);
    } catch (e) {
      return null;
    }
  }

  function setStoredTheme(theme) {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      /* ignore (private mode / storage disabled) */
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var toggles = document.querySelectorAll("[data-theme-toggle]");
    toggles.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var current = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
        var next = current === "dark" ? "light" : "dark";
        applyTheme(next);
        setStoredTheme(next);
        toggles.forEach(function (b) {
          b.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
        });
      });
    });

    /* ---------------- Mobile nav ---------------- */
    var navToggle = document.querySelector("[data-nav-toggle]");
    var mainNav = document.querySelector("[data-main-nav]");
    if (navToggle && mainNav) {
      navToggle.addEventListener("click", function () {
        var isOpen = mainNav.getAttribute("data-open") === "true";
        mainNav.setAttribute("data-open", isOpen ? "false" : "true");
        navToggle.setAttribute("aria-expanded", isOpen ? "false" : "true");
        document.body.style.overflow = isOpen ? "" : "hidden";
      });
      mainNav.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          mainNav.setAttribute("data-open", "false");
          navToggle.setAttribute("aria-expanded", "false");
          document.body.style.overflow = "";
        });
      });
    }

    /* ---------------- Menu con "Dịch vụ" ---------------- */
    var submenus = document.querySelectorAll("[data-submenu]");
    submenus.forEach(function (item) {
      var toggle = item.querySelector("[data-submenu-toggle]");
      if (!toggle) return;

      var setOpen = function (open) {
        item.setAttribute("data-open", open ? "true" : "false");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      };

      toggle.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(item.getAttribute("data-open") !== "true");
      });

      // Đóng khi bấm ra ngoài hoặc nhấn Esc
      document.addEventListener("click", function (e) {
        if (!item.contains(e.target)) setOpen(false);
      });
      item.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          setOpen(false);
          toggle.focus();
        }
      });
    });

    /* ---------------- Language switcher dropdown ---------------- */
    var langSwitch = document.querySelector("[data-lang-switch]");
    if (langSwitch) {
      var trigger = langSwitch.querySelector("[data-lang-trigger]");
      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        var isOpen = langSwitch.getAttribute("data-open") === "true";
        langSwitch.setAttribute("data-open", isOpen ? "false" : "true");
        trigger.setAttribute("aria-expanded", isOpen ? "false" : "true");
      });
      document.addEventListener("click", function (e) {
        if (!langSwitch.contains(e.target)) {
          langSwitch.setAttribute("data-open", "false");
          trigger.setAttribute("aria-expanded", "false");
        }
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          langSwitch.setAttribute("data-open", "false");
          trigger.setAttribute("aria-expanded", "false");
        }
      });
    }

    /* ---------------- Header scroll shadow ---------------- */
    var header = document.querySelector("[data-site-header]");
    if (header) {
      var onScroll = function () {
        header.setAttribute("data-scrolled", window.scrollY > 8 ? "true" : "false");
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    /* ---------------- Reveal on scroll ---------------- */
    var revealEls = document.querySelectorAll("[data-reveal]");
    if ("IntersectionObserver" in window && revealEls.length) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      );
      revealEls.forEach(function (el) {
        io.observe(el);
      });
    } else {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
    }

    /* ---------------- Trang Dịch vụ: làm nổi mục đang xem khi cuộn ---------------- */
    var serviceSections = document.querySelectorAll("[data-service-section]");
    var serviceLinks = document.querySelectorAll("[data-service-link]");
    if (serviceSections.length && serviceLinks.length && "IntersectionObserver" in window) {
      var setActive = function (id) {
        serviceLinks.forEach(function (link) {
          if (link.getAttribute("data-service-link") === id) {
            link.setAttribute("aria-current", "true");
          } else {
            link.removeAttribute("aria-current");
          }
        });
      };
      var visible = {};
      var spy = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            visible[entry.target.id] = entry.isIntersecting ? entry.intersectionRatio : 0;
          });
          // chọn mục đang chiếm nhiều diện tích nhìn thấy nhất
          var bestId = null,
            best = 0;
          Object.keys(visible).forEach(function (id) {
            if (visible[id] > best) {
              best = visible[id];
              bestId = id;
            }
          });
          if (bestId) setActive(bestId);
        },
        { rootMargin: "-25% 0px -45% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
      );
      serviceSections.forEach(function (s) {
        spy.observe(s);
      });
      setActive(serviceSections[0].id);
    }

    /* ---------------- Biểu mẫu liên hệ ----------------
       • Nếu thẻ <form> có data-endpoint (ví dụ link Formspree), lời nhắn được
         gửi thẳng tới đó.
       • Nếu không, trình duyệt mở ứng dụng email với nội dung soạn sẵn gửi
         tới địa chỉ trong data-mailto. Cách này chạy được ngay trên GitHub
         Pages mà không cần máy chủ. */
    var form = document.querySelector("[data-contact-form]");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var status = form.querySelector("[data-form-status]");
        var show = function (kind, msg) {
          if (!status) return;
          status.setAttribute("data-visible", "true");
          status.setAttribute("data-kind", kind);
          status.textContent = msg;
        };
        var data = new FormData(form);
        var endpoint = form.getAttribute("data-endpoint");
        if (endpoint) {
          fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
            .then(function (r) {
              if (!r.ok) throw new Error("send failed");
              show("success", form.getAttribute("data-success-message") || "Thank you.");
              form.reset();
            })
            .catch(function () {
              show("error", form.getAttribute("data-error-message") || "Error");
            });
          return;
        }
        var to = form.getAttribute("data-mailto") || "";
        var subject = (data.get("topic") || "") + " - " + (data.get("name") || "");
        var lines = [
          data.get("message") || "",
          "",
          "--",
          data.get("name") || "",
          data.get("phone") || "",
          data.get("email") || "",
        ];
        window.location.href =
          "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines.join("\n"));
        show("success", form.getAttribute("data-mail-message") || "");
      });
    }
  });
})();
