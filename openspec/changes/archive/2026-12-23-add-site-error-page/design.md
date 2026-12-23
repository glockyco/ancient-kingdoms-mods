## Context

There is no `website/src/routes/+error.svelte`. The shared layout renders `SearchPalette` before `<main>` (`website/src/routes/+layout.svelte:98-111`). The default error view has no direct navigation. `website/src/lib/components/HomeSearch.svelte:7-21` opens the palette only with JavaScript, and the shared layout hides `.js-only` controls without it (`website/src/routes/+layout.svelte:81-90`). This matches `openspec/specs/global-search/spec.md:23-26`.

`website/src/routes/+layout.ts:1-4` prerenders pages by default. `website/src/routes/+page.server.ts:17` opts the home page out. `website/vite.config.ts:61-65` selects the Cloudflare adapter. `website/cloudflare.config.ts:6-15` declares the `ASSETS` binding and leaves `worker.assets.notFoundHandling` and `worker.assets.runWorkerFirst` unset. With a Worker enabled, the adapter leaves the missing-asset setting unset and does not generate an asset `404.html` (`website/node_modules/@sveltejs/adapter-cloudflare/utils.js:32-39` and `website/node_modules/@sveltejs/adapter-cloudflare/index.js:79-92,157-175`).

The adapter writes the production bundle under `website/.cloudflare/output/v1/workers/default`. Its `worker.config.json:1` has an empty `assets` object and lists `index.js` as the main module under `bundle/`. The Worker checks its asset and prerendered path sets, delegates those requests to `ASSETS`, and calls `server.respond` for other requests (`website/.cloudflare/output/v1/workers/default/bundle/index.js:53-94`). The built preview returned HTTP 404, `content-type: text/html`, and `x-sveltekit-page: true` for `/does-not-exist` and `/items/no-such-item`. A live request to `/does-not-exist` returned the same status, headers, and default view. That live result does not establish which build is deployed.

## Goals / Non-Goals

**Goals:** Keep the correct status across direct navigation, in-app navigation, and Worker failures. Give users immediate recovery without requiring JavaScript. Make the current assets-first HTML miss flow render the same error page.

**Non-Goals:** Turn missing JS/images/database files into HTML documents. Change search ranking or build a second search service. Change the apex directory site's 404 policy.

## Decisions

### Use the shared root error component and layout

Add `website/src/routes/+error.svelte`. Read the status from the SvelteKit page state; distinguish 404 from 5xx without printing raw exception messages. Render a heading, short explanation, and links to `/`, `/items`, `/monsters`, `/zones`, `/map`, and other important overview pages where useful. Use the existing design tokens and responsive spacing. Open the existing `SearchPalette` through its state on a button with `js-only`; keep navigation anchors in the server-rendered markup. The shared layout already includes the palette and shortcut, so no duplicate search input or index is needed. Set a suitable page title and noindex metadata for error documents without relying on the home route's `Seo` props.

### Preserve the assets-first routing boundary

Keep [Cloudflare's default assets-first routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/). An HTML miss falls through to the Worker. Kit renders the root error component inside the shared layout with status 404 (`website/node_modules/@sveltejs/kit/src/runtime/server/respond.js:750-783` and `website/node_modules/@sveltejs/kit/src/runtime/server/page/respond_with_error.js:77-105`). No asset `404.html` is needed. Leave `worker.assets.notFoundHandling` unset. Using `"404-page"` can intercept browser navigations before the Worker at this site's compatibility date, including `/`, which has no static index ([Cloudflare navigation routing](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/#navigation-requests)).

Keep browser requests for missing CSS, JavaScript, and images as resource 404s, not HTML. Kit uses `Sec-Fetch-Dest` to distinguish those requests from documents (`website/node_modules/@sveltejs/kit/src/runtime/server/respond.js:61-76,771-783`). The built preview returned non-HTML 404s for all three resource types. A bare URL probe without a fetch destination can instead return a document 404. Test the actual subresource requests.

Reject a static-only `404.html` because it does not cover Worker page errors and risks a different recovery page. Leave `worker.assets.runWorkerFirst` unset rather than sending prerendered pages and images through the Worker when the asset layer already serves them.

## Risks / Trade-offs

- [Some deployment routes might bypass the Worker after an asset miss] → Check both a never-existing URL and a URL removed from a previous prerendered deployment against the built Cloudflare bundle and live deployment. Fix the routing boundary if either bypasses the root error component.
- [A Worker failure can affect shared layout or the search index] → Keep links and explanation in SSR HTML, hide inactive search controls without JavaScript, and avoid data-dependent rendering in the error component.
- [A generic 500 message can hide useful diagnostic detail] → Keep details in server logs; expose only safe recovery text to visitors.

## Migration Plan

Build the adapter output and verify direct 404 responses before deployment. After deployment, request an unknown URL and exercise a controlled Worker-error path. If the asset layer bypasses SvelteKit, fix that boundary before claiming that static document misses have the new page. Roll back the deployment if failure responses lose their status or direct navigation.

## Integration decisions

Use the final segment only on recognized entity paths. Bound and normalize plain text. Ignore malformed input, query parameters and fragments. Never automatically submit text or render raw markup. Use existing feedback navigation.
