## 1. Error recovery interface

- [x] 1.1 Implement `website/src/routes/+error.svelte` using the shared layout and the existing search-palette state. Distinguish 404 from 5xx, add safe title/noindex metadata, and render links to home, items, monsters, zones, and map. Verify server-rendered HTML for each status and keyboard activation of search.
- [x] 1.2 Keep direct links readable at 1440×900 and 390×844 without JavaScript, and hide the inactive search trigger. Verify dark/light themes, heading hierarchy, focus states, and responsive overflow in Chromium.

## 2. Delivery and status

- [x] 2.1 Inspect `website/cloudflare.config.ts` and the generated `worker.config.json` and `bundle/index.js` under `website/.cloudflare/output/v1/workers/default`. In the built preview, navigate to a never-existing URL and a previously valid but now absent document URL. Verify each returns the root error interface with HTTP 404 and matching assets still bypass the Worker.
- [x] 2.2 Exercise a controlled Worker-rendered 500 and confirm its safe message and original status. Verify missing JavaScript, CSS, and image subresources return non-HTML 404s using browser requests with the corresponding fetch destinations.
- [x] 2.3 Add a focused regression check for the observable 404/500 response and no-JavaScript navigation. Run the check alongside related route and asset tests. After authorized deployment verify the unknown-path HTTP response on the deployed custom domain before closing the change.

## 3. Recover from outdated entity links

- [x] 3.1 Test removed, encoded, malformed and excessively long slugs, missing assets and server errors. Confirm no automatic query, leaked parameters or inactive no-script controls.

## Candidate verification on 21 December 2026

The local Worker preserved 404 on unknown and formerly valid paths. Checked usable no-script navigation in dark and light at both widths, user-activated search, decoding boundaries and non-HTML asset failures. Injected a throwing loader into an isolated copy of the bundled server manifest. The response kept 500 and omitted the diagnostic. No production fault endpoint is needed. After deploying 0415f8d9 the custom domain returned HTTP 404 with recovery links in the original HTML for an unknown path.
