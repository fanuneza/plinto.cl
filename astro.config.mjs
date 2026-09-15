import { defineConfig, svgoOptimizer } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import robotsTxt from "astro-robots-txt";
import seoGraph from "@jdevalk/astro-seo-graph/integration";

const legacyWorkPaths = new Set(["/work/campaña-building-of-the-year-awards/", "/work/registro-fotográfico-usach/"]);

// IndexNow submission is a live network side effect. On Cloudflare Pages the
// build runs *before* the deployment is public, so a build-time ping can reach
// the service before the verification key and the updated pages are reachable
// — the source of the observed HTTP 403 ("User is unauthorized to access the
// site"). Routine local builds, CI checks, and previews must never submit.
// Submission is opt-in through an explicit switch, intended for a bounded
// post-deployment step (see scripts/ping-indexnow.mjs) that first confirms
// https://plinto.cl/<key>.txt is live. The public key route is always built
// regardless of this flag; only the network ping is gated.
const indexNowEnabled = process.env.INDEXNOW_SUBMIT === "true";

export default defineConfig({
  site: "https://plinto.cl",
  output: "static",
  trailingSlash: "always",
  prefetch: {
    prefetchAll: false,
    defaultStrategy: "hover",
  },
  build: {
    inlineStylesheets: "auto",
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname;
        return !legacyWorkPaths.has(decodeURI(pathname));
      },
    }),
    robotsTxt(),
    seoGraph({
      validateH1: true,
      validateUniqueMetadata: true,
      validateImageAlt: true,
      validateMetadataLength: true,
      validateInternalLinks: {
        skip: (href) =>
          href.startsWith("/api/") ||
          href.startsWith("/feed.xml") ||
          href.startsWith("/sitemap.xml") ||
          href.startsWith("/schemamap.xml") ||
          href.startsWith("/schema/"),
      },
      ...(indexNowEnabled
        ? {
            indexNow: {
              key: "591c2b87f0b68c44f260215f5d8e9da3",
              host: "plinto.cl",
              siteUrl: "https://plinto.cl",
            },
          }
        : {}),
      // Auto-emitting a `.md` alternate on *every* page advertises targets that
      // don't exist (home, about, contact, service, work index, 404 have no
      // Markdown endpoint) and, on noindex legacy aliases, a percent-encoded
      // href that never matches the decoded file on disk. The build hook then
      // strips each one and logs a warning. Instead we disable global emission
      // and advertise an explicit `<link rel="alternate" type="text/markdown">`
      // only from canonical work pages, which have real `.md` endpoints
      // (see src/pages/work/[...slug].md.ts and src/layouts/BaseLayout.astro).
      markdownAlternate: false,
    }),
  ],
  experimental: {
    svgOptimizer: svgoOptimizer(),
  },
});
