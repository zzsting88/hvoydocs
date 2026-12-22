(function () {
  const STORAGE_KEY = "hvoy-docs-sidebar-collapsed";
  const BUTTON_ID = "sidebar-collapse-toggle";

  function positionToggle() {
    const sidebar = document.getElementById("sidebar");
    const button = document.getElementById(BUTTON_ID);
    if (!sidebar || !button || !sidebar.offsetWidth) return;
    // Layout offsets ignore the sidebar's slide animation, even on a quick reopen.
    let right = sidebar.offsetWidth;
    for (let node = sidebar; node; node = node.offsetParent) {
      right += node.offsetLeft;
    }
    button.style.setProperty("--sidebar-toggle-left", right - button.offsetWidth / 2 + "px");
  }

  function labelToggle(button, collapsed) {
    const label = location.pathname.startsWith("/en/")
      ? (collapsed ? "Expand sidebar" : "Collapse sidebar")
      : (collapsed ? "展开左侧导航" : "收起左侧导航");
    if (button.title === label) return;
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function setCollapsed(collapsed) {
    document.documentElement.dataset.sidebarCollapsed = collapsed ? "true" : "false";
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? "true" : "false");
    } catch (_) {}

    const button = document.getElementById(BUTTON_ID);
    if (button) {
      button.setAttribute("aria-expanded", collapsed ? "false" : "true");
      labelToggle(button, collapsed);
      positionToggle();
    }
  }

  function getInitialCollapsed() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "true";
    } catch (_) {
      return false;
    }
  }

  function ensureToggle() {
    const sidebar = document.getElementById("sidebar");
    if (!sidebar) return;
    const existing = document.getElementById(BUTTON_ID);
    if (existing) {
      labelToggle(existing, document.documentElement.dataset.sidebarCollapsed === "true");
      return;
    }

    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.innerHTML = '<span aria-hidden="true"></span>';
    button.addEventListener("click", function () {
      setCollapsed(document.documentElement.dataset.sidebarCollapsed !== "true");
    });

    document.body.appendChild(button);
    setCollapsed(getInitialCollapsed());
    window.addEventListener("resize", positionToggle, { passive: true });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    return Promise.resolve();
  }

  function bindCopyButtons() {
    document.querySelectorAll(".support-copy:not([data-copy-bound])").forEach(function (button) {
      button.dataset.copyBound = "true";
      button.addEventListener("click", function () {
        const text = button.dataset.copyText || "";
        const original = button.innerHTML;
        copyText(text).then(function () {
          button.innerHTML = button.textContent.trim().toLowerCase().startsWith("copy")
            ? "Copied <span>✓</span>"
            : "已复制 <span>✓</span>";
          window.setTimeout(function () {
            button.innerHTML = original;
          }, 1400);
        });
      });
    });
  }

  function linkGuideHome() {
    // Keep the Hvoy logo linked to the main site and the help title linked to the guide index.
    const logo = document.querySelector("#navbar a.select-none:has(img.nav-logo)");
    if (!logo) return;
    const english = location.pathname.startsWith("/en/");
    const home = english ? "/en/docs/get-started/guides" : "/cn/docs/get-started/guides";
    let link = logo.nextElementSibling;
    if (!link?.classList.contains("guide-home-link")) {
      link = document.createElement("a");
      link.className = "guide-home-link";
      logo.after(link);
    }
    if (link.pathname !== home) link.href = home;
    const label = english ? "Help Center" : "帮助中心";
    if (link.textContent !== label) link.textContent = label;
    link.title = english ? "Back to the Help Center" : "返回帮助中心首页";
  }

  function boot() {
    ensureToggle();
    linkGuideHome();
    bindCopyButtons();
    const observer = new MutationObserver(function () {
      ensureToggle();
      linkGuideHome();
      bindCopyButtons();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
