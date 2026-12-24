import { afterEach, describe, expect, test, vi } from "vitest";

import {
  readStoredSidebarCollapsed,
  writeStoredSidebarCollapsed,
} from "./sidebar-state";

afterEach(() => vi.unstubAllGlobals());

describe("map sidebar persisted state", () => {
  test("a collapsed sidebar stays collapsed on the next visit", () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });

    expect(readStoredSidebarCollapsed()).toBe(false);
    writeStoredSidebarCollapsed(true);
    expect(readStoredSidebarCollapsed()).toBe(true);
    writeStoredSidebarCollapsed(false);
    expect(readStoredSidebarCollapsed()).toBe(false);
  });

  test("the sidebar opens and toggles when the browser blocks site storage", () => {
    const access = vi.fn(() => {
      throw new DOMException("Access is denied", "SecurityError");
    });
    vi.stubGlobal("localStorage", undefined);
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: access,
    });

    expect(readStoredSidebarCollapsed()).toBe(false);
    expect(() => writeStoredSidebarCollapsed(true)).not.toThrow();
    expect(access).toHaveBeenCalledTimes(2);
  });
});
