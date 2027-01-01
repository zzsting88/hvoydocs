(function () {
  const origin = "https://docs.hvoyai.com";
  const id = "hvoy-page-schema";

  function nativeTypes() {
    const types = new Set();
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      if (script.id === id) continue;
      try {
        const data = JSON.parse(script.textContent);
        for (const entity of [data, data?.["@graph"]].flat()) {
          for (const type of [entity?.["@type"]].flat()) types.add(type);
        }
      } catch {
        // A third-party script may not contain valid JSON.
      }
    }
    return types;
  }

  function update() {
    const path = location.pathname.replace(/\/$/, "");
    const content = document.querySelector("#content[data-page-href]");
    const page = content?.dataset.pageHref.replace(/^\/src\/_props/, "");
    const current = document.getElementById(id);
    const robots = document.querySelector('meta[name="robots"]')?.content || "";
    if (!/^\/(cn|en)\/docs\//.test(path) || page !== path ||
        !document.getElementById(path)?.hasAttribute("data-active-nav-item") || /\b(noindex|none)\b/i.test(robots)) {
      current?.remove();
      return;
    }

    const english = path.startsWith("/en/");
    const lang = english ? "en" : "zh";
    const url = origin + path;
    const title = content.dataset.pageTitle;
    const description = document.querySelector('meta[name="description"]')?.content;
    if (!title || !description) return;
    if (document.documentElement.lang !== lang) document.documentElement.lang = lang;

    // Classic Mint preview can restore its internal prefix on client-side navigation.
    for (const link of document.querySelectorAll('link[rel="canonical"], meta[property="og:url"]')) {
      const attr = link.tagName === "LINK" ? "href" : "content";
      if (link.getAttribute(attr) === origin + "/src/_props" + path) link.setAttribute(attr, url);
    }

    const root = english ? "/en/docs" : "/cn/docs";
    const guides = root + "/get-started/guides";
    const relay = root + "/relay/overview";
    const collection = path === guides || path === relay;
    const types = nativeTypes();
    const graph = [];
    if (!types.has("Article") && !types.has("TechArticle") && !types.has("CollectionPage")) {
      graph.push({
        "@type": collection ? "CollectionPage" : "Article",
        "@id": url + (collection ? "#collection" : "#article"),
        url, name: title, description, inLanguage: lang,
        ...(!collection && { headline: title, mainEntityOfPage: url }),
        publisher: { "@type": "Organization", name: "Hvoy", url: "https://www.hvoyai.com/" },
      });
    }
    if (!types.has("BreadcrumbList")) {
      const trail = [];
      if (path === guides) trail.push(["Hvoy", english ? "https://www.hvoyai.com/en/" : "https://www.hvoyai.com/"]);
      else trail.push([english ? "Hvoy Guides and FAQs" : "Hvoy 使用指南", origin + guides]);
      if (path.startsWith(root + "/relay/") && path !== relay) {
        trail.push([english ? "API Relay Guides" : "API 中转站教程索引", origin + relay]);
      }
      trail.push([title, url]);
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: trail.map(([name, item], index) => ({
          "@type": "ListItem", position: index + 1, name, item,
        })),
      });
    }
    if (!graph.length) return current?.remove();
    const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
    if (current?.textContent === json) return;
    const script = current || document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.textContent = json;
    if (!current) document.head.appendChild(script);
  }

  // Mint swaps the article and head separately without reloading the document.
  let pending = false;
  const observer = new MutationObserver(function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      update();
    });
  });
  observer.observe(document.head, { childList: true, subtree: true, attributeFilter: ["content", "href"] });
  observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ["data-page-href", "data-active-nav-item"] });
  update();
})();
