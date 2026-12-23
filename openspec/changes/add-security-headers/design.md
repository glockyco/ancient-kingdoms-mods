## Context

`website/_headers:14-43` sets the cache policy. The adapter copies those rules to `website/.cloudflare/output/v1/workers/default/assets/_headers` and adds rules for `/_app/*` and `/_app/immutable/*` at lines 45-54. Matching assets are served before the Worker (see [the error-page routing design](../archive/2026-12-23-add-site-error-page/design.md#preserve-the-assets-first-routing-boundary)). `website/src/routes/+layout.ts:1-4` prerenders pages by default, while `website/src/routes/+page.server.ts:17,37-43` opts the home page out and sets its cache policy in the Worker.

`website/src/app.html:16-100` contains the theme CSS and three inline scripts: stale-build recovery, theme and home layout setup, and table state. The body includes an inline style and the Cloudflare beacon (`website/src/app.html:102-108`). The root layout supplies no-script CSS (`website/src/routes/+layout.svelte:81-90`). JSON-LD comes from raw markup (`website/src/lib/components/JsonLd.svelte:16-19` and `website/src/lib/components/Breadcrumb.svelte:82-86`). The item tooltip sets a border color and inserts game tooltip HTML (`website/src/lib/components/ItemTooltip.svelte:18-37`).

The [apex directory preview](https://github.com/glockyco/compendiums.org/blob/a703d860d17c192a451b5e68a1976a179485894f/public/index.html#L82-L101) is an image inside a link, not an iframe. The directory has no embedder for the compendium. The comment at `website/src/routes/+layout.svelte:41` is not evidence that an embedder exists.

## Goals / Non-Goals

**Goals:** Enforce a restrictive script policy on every HTML response. Apply frame restrictions as HTTP headers on both delivery paths. Preserve current page rendering and the cache policy.

**Non-Goals:** Add an embedding feature or allow a parent origin based only on a comment. Change Cloudflare's challenge handling or the apex directory site.

## Decisions

### Let SvelteKit hash generated scripts; use HTTP headers for frame restrictions

Set `csp: { mode: "hash", directives: ... }` directly in `sveltekit({ ... })` at `website/vite.config.ts:61-79`. Kit accepts `csp` as a plugin option and registers its generated hydration script for hashing. Prerendered pages get a CSP meta element and Worker-rendered pages get an HTTP CSP header (`website/node_modules/@sveltejs/kit/src/runtime/server/page/render.js:555-564,580-599`). Kit rejects nonce mode during prerendering (`website/node_modules/@sveltejs/kit/src/runtime/server/page/render.js:70-78`).

Kit inserts the CSP meta element at `%sveltekit.head%`, which currently follows the stale-build recovery and theme scripts (`website/src/app.html:35-76`). Put the policy before the scripts it governs. Move the template's authored scripts to first-party files or pin each exact hash. Preserve early theme and home layout setup, stale-build recovery, and access to the table state metadata. Verify inline CSS and no-script CSS separately. If the policy blocks raw JSON-LD, add exact per-response hashes through a supported rendering boundary or change how the site emits the data. Do not allow arbitrary inline JavaScript.

Reject one full CSP for all HTML in `website/_headers`: a fixed hash list cannot cover route-dependent hydration and rendered JSON-LD. Reject Kit-only framing protection: Kit omits `frame-ancestors` from meta policies (`website/node_modules/@sveltejs/kit/src/runtime/server/page/csp.js:256-261`).

Use a static `/*` rule in `website/_headers` for `Content-Security-Policy: frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a `Permissions-Policy` disabling unused features. Preserve the cache rules. The browser enforces the framing header and the Kit meta policy together. Cover the static site-verification document with a path-specific resource policy because it is not rendered by Kit (`website/static/google279cf61d0b725839.html:1`).

Add equivalent headers at Kit's server `handle` response boundary. It can wrap the result of `resolve`, including the home page's `setHeaders` cache control (`website/node_modules/@sveltejs/kit/src/runtime/server/respond.js:499-538`). Append `frame-ancestors 'none'` to Kit's HTTP CSP without replacing its script hashes. Apply an explicit resource policy when Kit returns its static fatal-error template, which does not use the normal page renderer (`website/node_modules/@sveltejs/kit/src/runtime/server/page/respond_with_error.js:106-136`). The [Cloudflare static header rules](https://developers.cloudflare.com/workers/static-assets/headers/#custom-headers) do not cover Worker-generated responses.

### Restrict origins while preserving inline game styles

Start from `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `form-action 'self'`, `script-src 'self' https://static.cloudflareinsights.com` plus the hashes Kit supplies, `script-src-attr 'none'`, `worker-src 'self'`, `connect-src 'self' https://cloudflareinsights.com`, and `img-src 'self' data:`. Allow inline style attributes and style elements where the template, tooltip HTML, component output, or Svelte transitions require them. Do not extend this allowance to scripts. Inspect browser violations before adding an origin or capability. The map and search load first-party workers and data (`website/src/lib/db.ts:19-27`). Disable only browser features verified unused by these pages.

WebAssembly needs its own allowance. A policy with `default-src` or `script-src` blocks WebAssembly compilation unless it lists `'wasm-unsafe-eval'`, which does not permit JavaScript `eval` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy)). The database worker initializes sql.js (`website/src/lib/db.worker.ts:34-36`), and the [planned save import](../plan-shared-game-model/design.md#d12-save-import-reads-gamedat-in-the-browser-decided) uses sql.js too. A worker loaded from its own URL is governed by the policy on its script response, not the page that starts it. Every policy governing a context that compiles WebAssembly lists `'wasm-unsafe-eval'` and never `'unsafe-eval'`.

### Deny framing until a real embedder exists

The allowed parent-origin set is empty. `frame-ancestors 'none'` and `X-Frame-Options: DENY` agree. The apex image preview is a link, not a parent frame. `?theme=` remains a harmless theme override for unframed visits; it does not grant framing. If a future embedder appears, review its exact origin and revisit both framing headers before deployment; do not add `compendiums.org` as a speculative exception.

## Risks / Trade-offs

- [Kit hashes omit manually authored scripts or raw JSON-LD] → Account for every emitted script and verify structured data plus CSP violations in the browser.
- [A static rule does not affect Worker responses] → Inspect headers from home, 404, and static documents independently, and add Worker headers at the response boundary.
- [Style restrictions remove game-tooltip colors or break transitions] → Permit only the required inline-style forms and test tooltip rendering, theme, and map interactions.
- [Global `/*` headers affect non-HTML assets] → Keep resource restrictions on HTML only and use appropriate common headers on assets; inspect generated `_headers` precedence.

## Migration Plan

Add both policy paths in one deployment. Check the built prerendered documents, Worker responses, and browser behavior before releasing. Roll back the deployment if search, JSON-LD, theme, or map behavior breaks; do not leave a permissive temporary policy in production.
