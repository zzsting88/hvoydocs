import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

const origin = "https://docs.hvoyai.com";
const output = process.argv[2] || "dist/seo";
const config = JSON.parse(readFileSync("docs.json", "utf8"));

function excluded(meta) {
  return [meta.hidden, meta.noindex, meta.draft].some(value => /^true$/i.test(value)) ||
    /(?:^|[\s,])(noindex|none)(?:$|[\s,])/i.test(meta.robots);
}

function* pages(node) {
  if (excluded(node)) return;
  for (const key of ["languages", "tabs", "groups", "pages"]) {
    for (const item of node[key] || []) {
      if (typeof item === "string") {
        if (key === "pages") yield item;
      } else {
        yield* pages(item);
      }
    }
  }
}

function frontmatter(file) {
  const source = readFileSync(file, "utf8").trimStart();
  if (!/^---[ \t]*\r?\n/.test(source)) return {};
  const match = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*\r?$/m.exec(source);
  if (!match) throw new Error(`Unclosed frontmatter: ${file}`);
  return parse(match[1]) || {};
}

const urls = new Set();
for (const page of pages(config.navigation)) {
  if (/^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(page)) continue;
  const path = page.split(/[?#]/)[0].replace(/^\//, "").replace(/\.mdx?$/, "");
  if (!/^(cn|en)\//.test(path)) continue;
  const segments = path.split("/");
  if (segments.some(part => !part || part === "." || part === "..")) {
    throw new Error(`Invalid page path: ${page}`);
  }
  const file = [`${path}.mdx`, `${path}.md`].find(name => existsSync(name));
  if (!file) throw new Error(`Missing navigation page: ${page}`);
  if (!excluded(frontmatter(file))) {
    urls.add(`${origin}/${segments.map(encodeURIComponent).join("/")}`);
  }
}

function sitemapEntry(url) {
  const path = new URL(url).pathname.replace(/^\/(cn|en)\//, "");
  const cn = `${origin}/cn/${path}`;
  const en = `${origin}/en/${path}`;
  if (!urls.has(cn) || !urls.has(en)) return `  <url><loc>${url}</loc></url>`;
  return [
    "  <url>",
    `    <loc>${url}</loc>`,
    `    <xhtml:link rel="alternate" hreflang="zh" href="${cn}"/>`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${cn}"/>`,
    "  </url>",
  ].join("\n");
}

if (!urls.size) throw new Error("Refusing to publish an empty sitemap");
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...[...urls].sort().map(sitemapEntry),
  "</urlset>",
  "",
].join("\n");
const robots = `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;

// Nginx can keep serving the previous file until the replacement is complete.
mkdirSync(output, { recursive: true });
for (const [name, content] of [["sitemap.xml", sitemap], ["robots.txt", robots]]) {
  const target = join(output, name);
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, content, { mode: 0o644 });
  renameSync(temporary, target);
}
console.log(`Published ${urls.size} URLs to ${output}/sitemap.xml and updated robots.txt`);
