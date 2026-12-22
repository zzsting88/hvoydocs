(function () {
  // These direct links have their own menu and do not belong to the public help index.
  const pages = new Set([
    "/cn/docs/hvoyai/cpm-manual",
    "/cn/docs/hvoyai/cpm-auto",
    "/cn/docs/hvoyai/cpm-billing",
    "/en/docs/hvoyai/cpm-manual",
    "/en/docs/hvoyai/cpm-auto",
    "/en/docs/hvoyai/cpm-billing"
  ]);
  if (!pages.has(location.pathname.replace(/\/$/, ""))) return;

  // Mintlify cannot pair articles that are excluded from the public navigation.
  // Keep its dropdown and map only these articles by their shared URL suffix.
  function switchGuideLanguage(event) {
    const path = location.pathname.replace(/\/$/, "");
    if (!pages.has(path) || !document.querySelector("#content .guide-menu-source")) return;
    const item = event.target.closest("#localization-select-content [role=menuitem]");
    if (!item) return;
    const lang = item.id === "localization-select-item-en" ? "en" :
      item.id === "localization-select-item-cn" ? "cn" : null;
    if (!lang) return;
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    const target = "/" + lang + path.slice(3);
    if (!pages.has(target)) return;
    event.preventDefault();
    event.stopPropagation();
    if (target === path) {
      document.querySelector('#localization-select-trigger[aria-expanded="true"]')?.click();
      return;
    }
    location.assign(target + location.search + location.hash);
  }

  function syncGuideLanguage(path, active) {
    const root = document.documentElement;
    if (!active) {
      delete root.dataset.cpmLocale;
      return;
    }
    const english = path.startsWith("/en/");
    root.dataset.cpmLocale = root.lang = english ? "en" : "zh-CN";
    const label = english ? "English" : "简体中文";
    document.querySelectorAll("#localization-select-trigger > span").forEach(span => {
      if (span.textContent !== label) span.textContent = label;
    });
    const menu = document.getElementById("localization-select-content");
    if (menu) {
      const selected = menu.querySelector(english ? "#localization-select-item-en" : "#localization-select-item-cn");
      const check = menu.querySelector('[role="menuitem"] > svg');
      for (const option of menu.querySelectorAll("#localization-select-item-en, #localization-select-item-cn")) {
        const current = option === selected;
        option.removeAttribute("data-disabled");
        option.setAttribute("aria-disabled", "false");
        option.setAttribute("aria-selected", String(current));
        option.dataset.selected = String(current);
        const text = option.querySelector("p");
        text?.classList.toggle("text-primary", current);
        text?.classList.toggle("dark:text-primary-light", current);
        text?.classList.toggle("text-gray-800", !current);
        text?.classList.toggle("dark:text-gray-300", !current);
      }
      if (selected && check && check.parentNode !== selected) selected.append(check);
    }
    if (english) {
      document.querySelectorAll(".inline-local-search-input").forEach(input => {
        input.placeholder = "Search help articles";
      });
      document.querySelectorAll(".local-search-empty").forEach(message => {
        if (message.textContent === "没有找到匹配教程") message.textContent = "No results found";
        if (message.textContent === "请输入标题或正文关键词") message.textContent = "Enter a search term";
      });
    }
  }

  // Only the standalone articles supply a menu. Keep their links out of the public index.
  function syncGuideMenu() {
    const source = document.querySelector("#content .guide-menu-source");
    const path = location.pathname.replace(/\/$/, "");
    syncGuideLanguage(path, Boolean(source) && pages.has(path));
    document.querySelectorAll("#sidebar #navigation-items, #mobile-nav #navigation-items").forEach(function (items) {
      const current = items.querySelector(":scope > .guide-menu");
      if (!source) {
        current?.remove();
        return;
      }
      if (current?.dataset.path === path) return;

      const menu = document.createElement("div");
      menu.className = "guide-menu";
      menu.dataset.path = path;
      const header = document.createElement("div");
      header.className = "sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 lg:mb-2.5 font-semibold text-gray-900 dark:text-gray-200";
      const heading = document.createElement("h3");
      heading.className = "sidebar-title text-[length:inherit] font-[inherit] leading-[inherit]";
      heading.textContent = source.dataset.heading;
      header.appendChild(heading);
      const list = document.createElement("ul");
      list.className = "sidebar-group space-y-px";
      menu.append(header, list);
      source.querySelectorAll("[data-href]").forEach(function (entry) {
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.href = entry.dataset.href;
        link.textContent = entry.textContent;
        link.className = "flex items-start pr-3 py-1.5 text-left rounded-xl w-full focus-visible:-outline-offset-2 ";
        link.style.paddingLeft = "1rem";
        if (link.pathname === path) {
          link.setAttribute("aria-current", "page");
          link.className += "bg-primary/10 text-primary [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor] dark:text-primary-light dark:bg-primary-light/10";
        } else {
          link.className += "hover:bg-gray-600/5 dark:hover:bg-gray-200/5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300";
        }
        row.appendChild(link);
        list.appendChild(row);
      });
      if (current) current.replaceWith(menu);
      else items.appendChild(menu);
    });
  }

  function boot() {
    syncGuideMenu();
    document.addEventListener("click", switchGuideLanguage, true);
    document.addEventListener("keydown", switchGuideLanguage, true);
    const observer = new MutationObserver(syncGuideMenu);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
