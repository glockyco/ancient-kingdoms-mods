import { afterEach, expect, test, vi } from "vitest";

vi.mock("$app/env", () => ({ browser: true }));
vi.mock("#lib/database-assets.ts", () => ({ SEARCH_INDEX_URL: "/index.gz" }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("a failed search worker is replaced on the next search", async () => {
  const clients: Client[] = [];
  class Client {
    onerror!: (event: ErrorEvent) => void;
    onmessage!: (event: MessageEvent) => void;
    terminate = vi.fn();
    postMessage = vi.fn();
    constructor() {
      clients.push(this);
    }
  }
  vi.stubGlobal("Worker", Client);
  const { searchEntities, preloadSearchIndex } = await import("./search");
  preloadSearchIndex();
  const failed = Promise.allSettled([
    searchEntities("iron"),
    searchEntities("sword"),
  ]);
  const crash = () =>
    clients[0].onerror({ message: "offline" } as unknown as ErrorEvent);
  crash();
  expect((await failed).map((x) => x.status)).toEqual(["rejected", "rejected"]);
  expect(clients[0].terminate).toHaveBeenCalledOnce();

  const next = searchEntities("iron");
  expect(clients).toHaveLength(2);
  const [[configure], [search]] = clients[1].postMessage.mock.calls;
  expect(configure).toEqual({ kind: "configure", url: "/index.gz" });
  // A late event of the replaced worker must not reach the new one's search.
  crash();
  clients[0].onmessage({
    data: { id: search.id, results: [{ name: "obsolete" }] },
  } as MessageEvent);
  clients[1].onmessage({
    data: { id: search.id, results: [] },
  } as MessageEvent);
  expect(await next).toEqual([]);
});
