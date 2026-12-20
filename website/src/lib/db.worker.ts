import initSqlJs, { type Database, type SqlValue } from "sql.js-fts5";
import sqlWasmUrl from "sql.js-fts5/dist/sql-wasm.wasm?url";
import { inflatedBytes } from "./gzip";

/**
 * Content-hashed database URL, supplied by the main thread. The worker cannot
 * import it itself without emitting a second copy of the database under a
 * different hashed name (see src/lib/database-assets.ts).
 */
let databaseUrl: string | null = null;

interface ConfigureMessage {
  kind: "configure";
  url: string;
}

interface QueryRequest {
  kind: "query";
  id: number;
  sql: string;
  params: SqlValue[];
}

type WorkerMessage = ConfigureMessage | QueryRequest;

interface QueryResponse {
  id: number;
  rows?: unknown[];
  error?: string;
}

// sql.js caches even a rejected initialization promise and can leave
// callers waiting when its internal fetch fails. Acquire and validate
// bytes before entering that singleton. Keep the engine across DB retries.
let engine: ReturnType<typeof initSqlJs> | undefined;
async function loadEngine() {
  const response = await fetch(sqlWasmUrl);
  if (!response.ok)
    throw new Error(`Unable to load SQLite (${response.status})`);
  const wasmBinary = await response.arrayBuffer();
  if (!WebAssembly.validate(wasmBinary))
    throw new Error("Invalid SQLite module");
  return initSqlJs({ wasmBinary });
}

let databasePromise: Promise<Database> | null = null;

async function loadDatabase(): Promise<Database> {
  try {
    engine ??= loadEngine().catch((error: unknown) => {
      engine = undefined;
      throw error;
    });
    const SQL = await engine;
    if (!databaseUrl) {
      throw new Error("Database worker was queried before it was configured");
    }
    const response = await fetch(databaseUrl);
    if (!response.ok) {
      throw new Error(`Unable to load the database (${response.status})`);
    }
    return new SQL.Database(await inflatedBytes(response));
  } catch (error) {
    console.error("Compendium data loading failed", error);
    throw new Error(
      "The compendium data could not be loaded. Check your connection and try again.",
      { cause: error },
    );
  }
}

async function execute(request: QueryRequest): Promise<unknown[]> {
  databasePromise ??= loadDatabase().catch((error: unknown) => {
    databasePromise = null;
    throw error;
  });
  const database = await databasePromise;
  const statement = database.prepare(request.sql);
  try {
    statement.bind(request.params);
    const rows: unknown[] = [];
    while (statement.step()) rows.push(statement.getAsObject());
    return rows;
  } finally {
    statement.free();
  }
}

self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  if (event.data.kind === "configure") {
    databaseUrl = event.data.url;
    return;
  }

  const request = event.data;
  execute(request)
    .then((rows) => {
      const response: QueryResponse = { id: request.id, rows };
      self.postMessage(response);
    })
    .catch((error: unknown) => {
      const response: QueryResponse = {
        id: request.id,
        error: error instanceof Error ? error.message : String(error),
      };
      self.postMessage(response);
    });
};

export {};
