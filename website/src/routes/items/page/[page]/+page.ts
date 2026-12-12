import { browser } from "$app/env";
import { loadItemList } from "#lib/utils/item-list-client.ts";
import type { PageLoad } from "./$types";

// As on the first page: the complete list starts when this page is requested.
export const load: PageLoad = ({ data }) => {
  if (browser) loadItemList().catch(() => {});
  return data;
};
