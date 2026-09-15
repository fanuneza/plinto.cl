import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const root = process.cwd();
const distDir = join(root, "dist");
const distWorkDir = join(distDir, "work");
const workContentDir = join(root, "src", "content", "work");
const siteOrigin = "https://plinto.cl";

const canonicalSlugs = readdirSync(workContentDir)
  .filter((file) => file.endsWith(".mdx"))
  .map((file) => file.replace(/\.mdx$/, ""));

// Routes with no Markdown endpoint — they must never advertise a `.md`
// alternate (these were the spurious "stripped link" build warnings).
const nonWorkPages = ["/", "/about/", "/contact/", "/service/", "/work/", "/404"];

test.describe("markdown alternate contract", () => {
  test("canonical work pages advertise one resolvable, meaningful .md alternate", async ({ page, request }) => {
    expect(canonicalSlugs.length).toBeGreaterThan(0);

    for (const slug of canonicalSlugs) {
      await page.goto(`/work/${slug}/`);
      const link = page.locator('link[rel="alternate"][type="text/markdown"]');
      await expect(link, `/work/${slug}/ alternate count`).toHaveCount(1);

      const href = await link.getAttribute("href");
      expect(href, `/work/${slug}/ alternate href`).toMatch(new RegExp(`/work/${slug}\\.md$`));

      // The advertised URL must resolve to meaningful Markdown, not a redirect
      // or an HTML fallback.
      const mdPath = new URL(href as string).pathname;
      const res = await request.get(mdPath);
      expect(res.status(), `GET ${mdPath} status`).toBe(200);
      expect((res.headers()["content-type"] ?? "").toLowerCase(), `GET ${mdPath} content-type`).toContain("markdown");

      const body = await res.text();
      expect(body, `${mdPath} frontmatter`).toContain(`canonical: "${siteOrigin}/work/${slug}/"`);
      // Enriched body (summary + sections), not frontmatter only.
      expect(body, `${mdPath} body sections`).toContain("## ");
    }
  });

  test("routes without a .md endpoint advertise no markdown alternate", async ({ page }) => {
    for (const path of nonWorkPages) {
      await page.goto(path);
      const count = await page.locator('link[rel="alternate"][type="text/markdown"]').count();
      expect(count, `${path} must not advertise a markdown alternate`).toBe(0);
    }
  });

  test("legacy noindex aliases advertise nothing but keep their .md endpoint", async ({ page }) => {
    test.skip(!existsSync(distWorkDir), "dist not built");

    const legacyDirs = readdirSync(distWorkDir).filter(
      (entry) => statSync(join(distWorkDir, entry)).isDirectory() && !canonicalSlugs.includes(entry)
    );
    expect(legacyDirs.length, "expected at least one legacy alias").toBeGreaterThan(0);

    for (const dir of legacyDirs) {
      await page.goto(`/work/${dir}/`);
      const count = await page.locator('link[rel="alternate"][type="text/markdown"]').count();
      expect(count, `legacy ${dir} must not advertise a markdown alternate`).toBe(0);
      // Back-compat: the legacy `.md` endpoint is still generated.
      expect(existsSync(join(distWorkDir, `${dir}.md`)), `legacy ${dir}.md endpoint missing`).toBe(true);
    }
  });
});

test.describe("indexnow gating", () => {
  test("build-time submission is gated behind INDEXNOW_SUBMIT", () => {
    const config = readFileSync(join(root, "astro.config.mjs"), "utf8");
    expect(config, "gating flag present").toContain('process.env.INDEXNOW_SUBMIT === "true"');
    expect(config, "indexNow spread conditionally").toMatch(/\.\.\.\(indexNowEnabled\s*\?/);
  });

  test("the public key route is always built and serves the key verbatim", () => {
    test.skip(!existsSync(distDir), "dist not built");
    const key = "591c2b87f0b68c44f260215f5d8e9da3";
    const keyFile = join(distDir, `${key}.txt`);
    expect(existsSync(keyFile), "key route not built").toBe(true);
    expect(readFileSync(keyFile, "utf8").trim(), "key file content").toBe(key);
  });

  test("the post-deploy script refuses to submit without the explicit flag", () => {
    const out = execFileSync("node", [join(root, "scripts", "ping-indexnow.mjs")], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, INDEXNOW_SUBMIT: "" },
    });
    // Exits 0 having made no submission and no network call.
    expect(out).toContain("nothing to do");
  });
});
