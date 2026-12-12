## 1. Script policy

- [ ] 1.1 Add hash-mode `csp` directives to `sveltekit()` in `website/vite.config.ts` for approved first-party resources and Cloudflare analytics. Verify the built prerendered item HTML contains a CSP meta element and a Worker-rendered home response contains a CSP header.
- [ ] 1.2 Put the prerendered CSP meta element before the scripts it governs. Account for all three inline template scripts, Kit hydration, and JSON-LD from `JsonLd.svelte` and `Breadcrumb.svelte`. Preserve stale-build recovery, immediate theme and home layout setup, table state, and structured data without arbitrary inline script permission. Verify the emitted scripts in Chromium.
- [ ] 1.3 Permit only the inline style forms needed by template CSS, tooltip HTML, Svelte components, and transitions. Verify colors, theme, and tooltip rendering on item and quest pages in Chromium.
- [ ] 1.4 Add `'wasm-unsafe-eval'`, and never `'unsafe-eval'`, to every policy that governs a context compiling WebAssembly, including the database worker's script response if it receives a resource policy. Verify in Chromium that the map's search, popups and selection query the database under the built policy without CSP reports.

## 2. Header coverage

- [ ] 2.1 Add frame, MIME sniffing, referrer, and limited browser-feature headers to `website/_headers`. Keep its cache rules and the adapter's `/_app/*` and `/_app/immutable/*` rules. Inspect the built `assets/_headers` and HTTP responses for a prerendered page, the static site-verification document, and a non-HTML asset.
- [ ] 2.2 Add equivalent headers at Kit's server response boundary. Preserve the generated script hashes and the home page's cache control. Verify coverage on `/`, a 404 document, and a Worker 500, including the fallback template if Kit uses it. Check that policies are neither duplicated nor weakened.
- [ ] 2.3 Add focused checks for policy generation and both response paths, including `frame-ancestors 'none'`, `X-Frame-Options: DENY`, and rejection of an unapproved script and inline event handler. Run only the targeted checks and verify real browser enforcement.

## 3. Browser and release verification

- [ ] 3.1 Build the site and exercise home, item, tooltip, global search, map, and `?theme=light` at 1440×900 and 390×844 with Chromium. Inspect console CSP reports, beacon traffic, JSON-LD, database-worker loading, and denied framing.
- [ ] 3.2 Verify static HTML, assets, home, and unknown-path response headers on the deployed Cloudflare custom domain. Confirm status and cache behavior stay intact; do not release if policy restrictions disable site content.
