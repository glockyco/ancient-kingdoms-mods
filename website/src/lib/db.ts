import { browser } from "$app/env";
import type { SqlValue } from "sql.js-fts5";
import { COMPENDIUM_DB_URL } from "./database-assets";

interface QueryResponse<T = unknown> {
  id: number;
  rows?: T[];
  error?: string;
}
interface PendingQuery<T> {
  resolve: (rows: T[]) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextRequestId = 1;
const pending = new Map<number, PendingQuery<unknown>>();

function workerClient(): Worker {
  if (!browser) throw new Error("Database can only be accessed in the browser");
  if (worker) return worker;
  const client = new Worker(new URL("./db.worker.ts", import.meta.url), {
    type: "module",
  });
  // The worker cannot resolve the hashed database URL itself; see
  // src/lib/database-assets.ts. This message is queued before any query.
  client.postMessage({ kind: "configure", url: COMPENDIUM_DB_URL });
  client.onmessage = (event: MessageEvent<QueryResponse>) => {
    if (worker !== client) return;
    const response = event.data;
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    if (response.error) request.reject(new Error(response.error));
    else request.resolve(response.rows ?? []);
  };
  client.onerror = (event) => {
    event.preventDefault();
    if (worker !== client) return;
    worker = null;
    client.terminate();
    console.error("Compendium data worker failed", event.message);
    const error = new Error(
      "The compendium data could not be loaded. Check your connection and try again.",
    );
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };
  worker = client;
  return client;
}

export function query<T = unknown>(
  sql: string,
  params: SqlValue[] = [],
): Promise<T[]> {
  const client = workerClient();
  const id = nextRequestId++;
  return new Promise<T[]>((resolve, reject) => {
    pending.set(id, {
      resolve: resolve as (rows: unknown[]) => void,
      reject: reject as (error: Error) => void,
    });
    client.postMessage({ kind: "query", id, sql, params });
  });
}

export async function queryOne<T = unknown>(
  sql: string,
  params: SqlValue[] = [],
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function queryScalar<T = unknown>(
  sql: string,
  params: SqlValue[] = [],
): Promise<T | null> {
  const row = await queryOne<Record<string, unknown>>(sql, params);
  return row ? (Object.values(row)[0] as T) : null;
}

/** Start the shared worker and load the database without blocking the caller. */
export function preloadDb(): void {
  if (!browser) return;
  query("SELECT 1").catch(() => {
    // A missing optional artifact (for example before prebuild) is surfaced by
    // the query that requested it; preload must remain best-effort.
  });
}
