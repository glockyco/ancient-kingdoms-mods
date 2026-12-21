import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goto } from "$app/navigation";
import { page } from "$app/state";
import { getNormalizedUrlSearch, replacePageUrl } from "./url";

vi.mock("$app/navigation", () => ({ goto: vi.fn() }));
vi.mock("$app/state", () => ({ page: { state: { source: "catalog" } } }));

beforeEach(() => {
  vi.stubGlobal("window", {
    location: new URL(
      "https://example.test/items?items.search=iron&amp;tag=keep#catalog",
    ),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("combines Steam normalization, filters and panel updates in one shallow replacement", async () => {
  expect(getNormalizedUrlSearch()).toBe("?items.search=iron&tag=keep");
  replacePageUrl((url) => url.searchParams.set("items.search", "iron ore"));
  replacePageUrl((url) => url.searchParams.set("statsPanel", "1"));
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  expect(goto).toHaveBeenCalledExactlyOnceWith(
    new URL(
      "https://example.test/items?items.search=iron+ore&tag=keep&statsPanel=1#catalog",
    ),
    { shallow: true, replace: true, state: page.state },
  );
});

it("does not overwrite navigation away from the table", async () => {
  getNormalizedUrlSearch();
  window.location.href = "https://example.test/items/iron_ore";
  await Promise.resolve();
  expect(goto).not.toHaveBeenCalled();
});

it("skips a batch whose second update undoes the first", async () => {
  replacePageUrl((url) => {
    url.hash = "#other";
  });
  replacePageUrl((url) => {
    url.hash = "#catalog";
  });
  await Promise.resolve();
  expect(goto).not.toHaveBeenCalled();
});
