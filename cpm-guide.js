(function () {
  // These direct links have their own menu and do not belong to the public help index.
  const pages = new Set([
    "/cn/docs/hvoyai/cpm-manual",
    "/cn/docs/hvoyai/cpm-auto",
    "/cn/docs/hvoyai/cpm-billing"
  ]);
  if (!pages.has(location.pathname.replace(/\/$/, ""))) return;

  // Only the standalone articles supply a menu. Keep their links out of the public index.
  function syncGuideMenu() {
    const source = document.querySelector("#content .guide-menu-source");
    const path = location.pathname.replace(/\/$/, "");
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
    const observer = new MutationObserver(syncGuideMenu);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
