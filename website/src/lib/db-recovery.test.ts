import { afterEach, expect, test, vi } from "vitest";

vi.mock("$app/env", () => ({ browser: true }));
vi.mock("./database-assets", () => ({ COMPENDIUM_DB_URL: "/db.gz" }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

test("fatal worker failure rejects all requests and permits one fresh client", async () => {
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
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { query, preloadDb } = await import("./db");
  preloadDb();
  const failed = Promise.allSettled([query("a"), query("b")]);
  const crash = () =>
    clients[0].onerror({
      message: "offline",
      preventDefault: vi.fn(),
    } as unknown as ErrorEvent);
  crash();
  expect((await failed).map((x) => x.status)).toEqual(["rejected", "rejected"]);
  expect(clients).toHaveLength(1);
  expect(clients[0].terminate).toHaveBeenCalledOnce();
  const next = Promise.all([query("c"), query("d")]);
  expect(clients).toHaveLength(2);
  crash();
  for (const [msg] of clients[1].postMessage.mock.calls) {
    if (msg.kind !== "query") continue;
    clients[0].onmessage({
      data: { id: msg.id, rows: ["obsolete"] },
    } as MessageEvent);
    clients[1].onmessage({ data: { id: msg.id, rows: [] } } as MessageEvent);
  }
  expect(await next).toEqual([[], []]);
});

vi.mock("sql.js-fts5", () => ({
  default: async () => ({
    Database: class {
      prepare() {
        return { step: () => false, free: vi.fn(), bind: vi.fn() };
      }
    },
  }),
}));
vi.mock("./gzip", () => ({ inflatedBytes: async () => new Uint8Array() }));

test.each(["wasm", "invalid wasm", "database"])(
  "concurrent requests recover after a failed %s download",
  async (failure) => {
    const postMessage = vi.fn();
    const scope = {
      postMessage,
      onmessage: vi.fn<(event: MessageEvent) => void>(),
    };
    vi.stubGlobal("self", scope);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchDb = vi.fn().mockResolvedValue({ ok: true });
    // Minimal valid WebAssembly module (magic and version).
    const fetchEngine = vi
      .fn()
      .mockResolvedValue(
        new Response(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])),
      );
    if (failure === "database")
      fetchDb.mockRejectedValueOnce(new Error("offline"));
    if (failure === "wasm")
      fetchEngine.mockRejectedValueOnce(new Error("offline"));
    if (failure === "invalid wasm")
      fetchEngine.mockResolvedValueOnce(new Response("truncated"));
    vi.stubGlobal("fetch", (url: string) =>
      url === "/db.gz" ? fetchDb() : fetchEngine(),
    );
    await import("./db.worker");
    const send = (data: object) => scope.onmessage({ data } as MessageEvent);
    send({ kind: "configure", url: "/db.gz" });
    const run = (id: number) =>
      send({ kind: "query", id, sql: "SELECT 1", params: [] });
    run(1);
    run(2);
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(2));
    expect(fetchEngine).toHaveBeenCalledOnce();
    expect(fetchDb).toHaveBeenCalledTimes(failure === "database" ? 1 : 0);
    expect(postMessage.mock.calls.every(([x]) => x.error)).toBe(true);
    run(3);
    run(4);
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(4));
    expect(fetchDb).toHaveBeenCalledTimes(failure === "database" ? 2 : 1);
    expect(fetchEngine).toHaveBeenCalledTimes(failure === "database" ? 1 : 2);
    expect(postMessage.mock.calls.slice(2).map(([x]) => x.rows)).toEqual([
      [],
      [],
    ]);
  },
);
