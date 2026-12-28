import { resolve } from "$app/paths";

let request: Promise<Readonly<Record<string, string>>> | null = null;

/**
 * The tooltip of an item. The first call fetches the tooltips of all items,
 * a fraction of the database's size, and later calls reuse them. A failed
 * request is retried on the next call.
 */
export async function loadItemTooltip(itemId: string): Promise<string | null> {
  request ??= fetch(resolve("items/tooltips.json"))
    .then((response) => {
      if (!response.ok)
        throw new Error(`Item tooltips returned ${response.status}`);
      return response.json() as Promise<Record<string, string>>;
    })
    .catch((error: unknown) => {
      request = null;
      throw error;
    });
  return (await request)[itemId] ?? null;
}
