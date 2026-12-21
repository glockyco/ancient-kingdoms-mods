## Context

Iron Ore sent 213 worker queries including a repeated sequence of 105 identical SQL and parameter pairs. Pack 100 Arrows sent 145 with 71 repeated. Before the reuse change the selection resolver and popup each assembled the same item model. The implementation now passes one model to the popup. See the matched comparison in tasks.md for the measured limits.

## Decisions

Follow plan-shared-game-model D3, D7, D8 and D16. Pass one selection-scoped result to the highlight and details projections. Concurrent-only deduplication misses the second sequential read. Key the request by category, identity and data generation. Release the model after replacement or failure. Keep the established server cache independent.

Use one generation across search, click, popup links, history, close and initialization. Check it before mutating data, URL, highlights, camera, loading or errors. A race is a risk identified in code, not a confirmed incident. Compose with recover-browser-data-loads.

## Measurement

Trace local messages separately from HTTP transfers. Cold mobile links transferred about 6.35–6.40 MB including roughly 4.55 MB SQLite and 0.44 MB WASM. Measure visible-target and usable-details times independently. Retain a baseline on matched hardware and data. A second payload requires revisiting D8 with evidence.
