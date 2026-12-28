import { getDb } from "#lib/db.server.ts";
import type { RequestHandler } from "./$types";

export const prerender = true;

export const GET: RequestHandler = () =>
  Response.json(
    Object.fromEntries(
      (
        getDb()
          .prepare(
            "SELECT id, tooltip_html FROM items WHERE tooltip_html IS NOT NULL ORDER BY id",
          )
          .all() as Array<{ id: string; tooltip_html: string }>
      ).map((row) => [row.id, row.tooltip_html]),
    ),
  );
