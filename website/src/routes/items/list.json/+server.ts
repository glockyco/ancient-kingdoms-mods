import { getItemListPayload } from "#lib/queries/items.server.ts";
import type { RequestHandler } from "./$types";

export const prerender = true;

export const GET: RequestHandler = async () =>
  Response.json(await getItemListPayload());
