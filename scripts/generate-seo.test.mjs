import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./generate-seo.mjs", import.meta.url));

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "hvoy-seo-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const lang of ["cn", "en"]) mkdirSync(join(cwd, lang));
  return {
    write: (path, contents) => writeFileSync(join(cwd, path), contents),
    read: name => readFileSync(join(cwd, "public", name), "utf8"),
    build: navigation => {
      writeFileSync(join(cwd, "docs.json"), JSON.stringify({ navigation }));
      execFileSync(process.execPath, [script, "public"], { cwd, stdio: "pipe" });
    },
  };
}

test("only publishes visible local navigation pages, once per URL", t => {
  const { write, read, build } = fixture(t);
  write("cn/start.mdx", "---\nnoindex: false\n---\n# Hello");
  write("en/a&b.md", "# A & B");
  write("en/unlisted.mdx", "# Not in navigation");
  write("en/hidden.mdx", "---\nhidden: true # internal\n---");
  write("en/private.mdx", "---\r\nnoindex: true\r\n---\r\n");
  write("en/robots.mdx", '---\nrobots: "follow, NOINDEX"\n---');
  build({ languages: [
    { language: "cn", tabs: [{ pages: ["cn/start", "/cn/start#top"] }] },
    { language: "en", tabs: [{ pages: [
      { group: "Public", pages: ["en/a&b", "en/hidden", "en/private", "en/robots"] },
      { group: "Hidden", hidden: true, pages: ["en/unlisted"] },
      "https://www.hvoyai.com/",
    ] }] },
  ] });
  const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(urls, ["https://docs.hvoyai.com/cn/start", "https://docs.hvoyai.com/en/a%26b"]);
  assert.equal(read("robots.txt"), "User-agent: *\nAllow: /\n\nSitemap: https://docs.hvoyai.com/sitemap.xml\n");
});

test("updates on removal and keeps the last good files if a deploy is incomplete", t => {
  const { write, read, build } = fixture(t);
  write("cn/start.mdx", "# Start");
  write("en/start.mdx", "# Start");
  build({ pages: ["cn/start", "en/start"] });
  const paired = read("sitemap.xml");
  assert.match(paired, /xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml"/);
  for (const [lang, path] of [["zh", "cn"], ["en", "en"], ["x-default", "cn"]]) {
    const alternate = `<xhtml:link rel="alternate" hreflang="${lang}" href="https://docs.hvoyai.com/${path}/start"/>`;
    assert.equal(paired.split(alternate).length - 1, 2);
  }
  write("en/start.mdx", "---\nnoindex: true\n---\n# Start");
  build({ pages: ["cn/start", "en/start"] });
  assert.doesNotMatch(read("sitemap.xml"), /hreflang|en\/start/);
  build({ pages: ["cn/start"] });
  const xml = read("sitemap.xml");
  assert.doesNotMatch(xml, /en\/start/);
  assert.throws(() => build({ pages: ["cn/missing"] }), /Missing navigation page/);
  assert.throws(() => build({ pages: [] }), /empty sitemap/);
  write("cn/start.mdx", "---\nnoindex: true");
  assert.throws(() => build({ pages: ["cn/start"] }), /Unclosed frontmatter/);
  assert.equal(read("sitemap.xml"), xml);
});
