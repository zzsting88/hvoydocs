(function () {
  const PAGES = [
    ["/cn/docs/get-started/guides", "教程导航"],
    ["/cn/docs/get-started/help", "获取支持"],
    ["/cn/docs/faq/user", "用户FAQ"],
    ["/cn/docs/hvoyai/verify", "注册专属验证链接"],
    ["/cn/docs/hvoyai/price-api", "第三方价格接口规范"],
    ["/cn/docs/hvoyai/rank", "hvoy榜单排序逻辑"],
    ["/cn/docs/hvoyai/index-rank", "hvoy首页排序逻辑", "hvoy首页推荐逻辑 首页推荐"],
    ["/cn/docs/faq/partner", "中转站站长指南", "站长FAQ 站长常见问题 站点收录 中转站收录 站点掉榜"],
    ["/cn/docs/hvoyai/recharge-user", "第三方代充用户指南", "选购与售后 代充选购 账号续费 代充售后 没到账 成品号 卡密无效 订单投诉 投诉订单 维权 退款 商家失联 16688 查单 订单投诉时限 商品不符 货不对板"],
    ["/cn/docs/hvoyai/recharge-merchant", "第三方代充商家指南", "代充收录 店铺收录 商家收录 套餐匹配 展示条件 商品未展示 未展示原因 商品没显示 审核时长 转化率 店铺入驻 16688 店铺收录申请 申请收录 代充站管理 提交店铺 提交代充店铺 线上提交 在线提交 我的申请 审核进度 绑定店铺 店铺管理 管理店铺 展示次数 跳转次数"],
    ["/cn/docs/hvoyai/domestic-token-plan", "国产模型 Token Plan 对比", "国产模型Token Plan"],
    ["/cn/docs/hvoyai/user-benefits", "hvoy用户福利"],
    ["/cn/docs/hvoyai/tokenUsage", "免费 Token 使用", "免费Token使用"],
    ["/en/docs/get-started/guides", "Guide Index"],
    ["/en/docs/get-started/help", "Get Support"],
    ["/en/docs/faq/user", "User FAQ"],
    ["/en/docs/hvoyai/verify", "Dedicated Verification Links"],
    ["/en/docs/hvoyai/price-api", "Third-Party Price API Specification"],
    ["/en/docs/hvoyai/rank", "How Hvoy Ranks Sites"],
    ["/en/docs/hvoyai/index-rank", "How Hvoy Ranks Sites on the Homepage", "homepage recommendation logic"],
    ["/en/docs/faq/partner", "Guide for API Relay Operators", "partner FAQ site operator registration"],
    ["/en/docs/hvoyai/recharge-user", "Buyer Guide", "buyer guide user guide top up top-up topup recharge subscription renew payment complaint order lookup refund"],
    ["/en/docs/hvoyai/recharge-merchant", "Merchant Guide", "merchant guide top up top-up topup recharge submit shop shop review listing status missing products store impressions clicks"],
    ["/en/docs/hvoyai/domestic-token-plan", "Token Plans for Chinese Models"],
    ["/en/docs/hvoyai/user-benefits", "Hvoy User Benefits"],
    ["/en/docs/hvoyai/tokenUsage", "Free Token Usage"]
  ];

  const indexes = new Map();
  let activeInput;
  let activePanel;

  function currentLanguage() {
    return location.pathname.startsWith("/en/") ? "en" : "cn";
  }

  function normalize(text) {
    return (text || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function extractMainText(doc) {
    const main = doc.querySelector("#content") || doc.querySelector("main") || doc.body;
    const clone = main.cloneNode(true);
    clone.querySelectorAll("script, style, nav, aside, header, footer, svg, button").forEach((el) => el.remove());
    clone.querySelectorAll(".help-home-list span, .help-home-list small").forEach((el) => el.append(" "));
    return clone.textContent.replace(/\s+/g, " ").trim();
  }

  function fallbackText(url, title) {
    return `${title} ${url.replace(/[-/]/g, " ")}`;
  }

  // Search the topic directory without downloading every relay article on focus.
  async function relayIndex(lang) {
    const url = `/${lang}/docs/relay/overview`;
    const title = lang === "en" ? "API Relay Guides" : "中转站知识";
    const entries = [{ url, title, text: fallbackText(url, title) }];
    try {
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok) return entries;
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      for (const link of doc.querySelectorAll(".relay-topic a[href]")) {
        const path = link.getAttribute("href");
        const heading = link.querySelector("span")?.textContent.trim();
        if (!heading || !path.startsWith(`/${lang}/docs/relay/`)) continue;
        entries.push({
          url: path,
          title: heading,
          label: link.title,
          text: link.querySelector("small")?.textContent.trim() || heading,
          keywords: path.split("/").pop().replace(/-/g, " ")
        });
      }
    } catch (_) {
      // Keep the directory link available if the preview is offline.
    }
    return entries;
  }

  function buildIndex() {
    const lang = currentLanguage();
    if (indexes.has(lang)) return indexes.get(lang);
    const pages = PAGES.filter(([url]) => url.startsWith(`/${lang}/`));
    const indexPromise = Promise.all(
      pages.map(([url, title, keywords]) =>
        fetch(url, { credentials: "same-origin" })
          .then((res) => (res.ok ? res.text() : ""))
          .then((html) => {
            if (!html) return { url, title, keywords, text: fallbackText(url, title) };
            const doc = new DOMParser().parseFromString(html, "text/html");
            const pageTitle = doc.querySelector("h1")?.textContent?.trim() || title;
            return { url, title: pageTitle, label: title, keywords, text: extractMainText(doc) || fallbackText(url, title) };
          })
          .catch(() => ({ url, title, keywords, text: fallbackText(url, title) }))
      ).concat(relayIndex(lang))
    ).then((results) => results.flat());
    indexes.set(lang, indexPromise);
    return indexPromise;
  }

  function scorePage(page, terms, rawQuery) {
    const title = normalize(page.title);
    const text = normalize(page.text);
    // A sidebar label may be shorter than the article title, e.g. "Buyer Guide".
    const label = normalize(page.label);
    let score = rawQuery === label || rawQuery === title ? 40 : 0;

    if (title.includes(rawQuery) || label.includes(rawQuery)) score += 20;
    if (text.includes(rawQuery)) score += 8;
    if (normalize(page.keywords).includes(rawQuery)) score += 14;

    for (const term of terms) {
      if (!term) continue;
      if (title.includes(term) || label.includes(term)) score += 10;
      if (text.includes(term)) score += 3;
    }

    return score;
  }

  function snippet(page, terms) {
    const text = page.text.replace(/\s+/g, " ").trim();
    const lower = text.toLowerCase();
    const firstHit = terms.some((term) => normalize(page.title).includes(term)) ? 0 : terms.map((term) => lower.indexOf(term)).filter((pos) => pos >= 0).sort((a, b) => a - b)[0] || 0;
    const start = Math.max(0, firstHit - 36);
    const value = text.slice(start, start + 118);
    return `${start > 0 ? "..." : ""}${value}${start + 118 < text.length ? "..." : ""}`;
  }

  function renderResults(query, panel, pages) {
    const rawQuery = normalize(query);
    const terms = rawQuery.split(/[ ,，。；;、]+/).filter(Boolean);

    if (!rawQuery) {
      panel.innerHTML = `<div class="local-search-empty">${currentLanguage() === "en" ? "Enter a search term" : "请输入标题或正文关键词"}</div>`;
      panel.dataset.open = "false";
      return;
    }

    const matches = pages
      .map((page) => ({ ...page, score: scorePage(page, terms, rawQuery) }))
      .filter((page) => page.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    panel.dataset.open = "true";

    if (!matches.length) {
      panel.innerHTML = `<div class="local-search-empty">${currentLanguage() === "en" ? "No results found" : "没有找到匹配教程"}</div>`;
      return;
    }

    panel.replaceChildren(...matches.map((page) => {
      const link = document.createElement("a");
      link.className = "local-search-result";
      link.href = page.url;
      const title = document.createElement("span");
      title.textContent = page.title;
      const description = document.createElement("small");
      description.textContent = snippet(page, terms);
      link.append(title, description);
      return link;
    }));
  }

  function closeSearch() {
    if (activePanel) activePanel.dataset.open = "false";
  }

  function createSearch(entry) {
    const holder = document.createElement("div");
    holder.className = "inline-local-search";
    holder.innerHTML = `
      <label class="inline-local-search-field">
        <span aria-hidden="true">⌕</span>
        <input class="inline-local-search-input" type="search" aria-label="搜索教程" placeholder="搜索教程标题或正文关键词" />
      </label>
      <div class="inline-local-search-results" data-open="false">
        <div class="local-search-empty">请输入标题或正文关键词</div>
      </div>
    `;

    entry.replaceWith(holder);
    const input = holder.querySelector(".inline-local-search-input");
    const panel = holder.querySelector(".inline-local-search-results");

    input.addEventListener("focus", function () {
      activeInput = input;
      activePanel = panel;
      if (input.value.trim()) panel.dataset.open = "true";
      buildIndex().then((pages) => {
        if (document.activeElement === input) renderResults(input.value, panel, pages);
      });
    });

    input.addEventListener("input", function () {
      activeInput = input;
      activePanel = panel;
      buildIndex().then((pages) => {
        if (document.activeElement === input) renderResults(input.value, panel, pages);
      });
    });

    panel.addEventListener("click", function (event) {
      const link = event.target.closest(".local-search-result");
      if (link) closeSearch();
    });
  }

  function bindSearchEntry() {
    const lang = currentLanguage();
    document.querySelectorAll(".inline-local-search-input").forEach((input) => {
      if (input.dataset.locale === lang) return;
      input.dataset.locale = lang;
      input.placeholder = lang === "en" ? "Search help articles" : "搜索教程标题或正文关键词";
      input.setAttribute("aria-label", lang === "en" ? "Search help articles" : "搜索教程");
      input.value = "";
      closeSearch();
    });
    document.querySelectorAll("#search-bar-entry, #search-bar-entry-mobile").forEach((entry) => {
      if (entry.dataset.localSearchBound) return;
      entry.dataset.localSearchBound = "true";
      createSearch(entry);
    });
  }

  function hideAssistantWidgets() {
    document
      .querySelectorAll(
        '#assistant-entry, #assistant-entry-mobile, [id*="assistant"], [data-testid*="assistant"], [aria-label*="assistant" i], [aria-label*="ask" i]'
      )
      .forEach((el) => {
        if (!el.closest(".inline-local-search")) el.style.setProperty("display", "none", "important");
      });

    document.querySelectorAll("button, a, [role='button']").forEach((el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      const marker = `${el.id} ${el.className || ""} ${el.getAttribute("aria-label") || ""} ${el.getAttribute("data-testid") || ""}`.toLowerCase();
      const looksLikeAssistant = /assistant|ask|chat/.test(marker);
      const isFloatingCorner =
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        (style.position === "fixed" || style.position === "sticky") &&
        rect.width <= 96 &&
        rect.height <= 96 &&
        (rect.right > window.innerWidth - 160 || rect.left < 160) &&
        rect.bottom > window.innerHeight - 180;

      if (el.id !== "sidebar-collapse-toggle" && (looksLikeAssistant || isFloatingCorner)) {
        el.style.setProperty("display", "none", "important");
      }
    });
  }

  function boot() {
    bindSearchEntry();
    hideAssistantWidgets();

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeSearch();
        if (document.activeElement === activeInput) activeInput.blur();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        const input = [...document.querySelectorAll(".inline-local-search-input")].find((item) => item.getClientRects().length);
        if (!input) return;
        event.preventDefault();
        input.focus();
      }
    });

    document.addEventListener("mousedown", function (event) {
      if (!event.target.closest(".inline-local-search")) closeSearch();
    });

    const observer = new MutationObserver(function () {
      bindSearchEntry();
      hideAssistantWidgets();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
