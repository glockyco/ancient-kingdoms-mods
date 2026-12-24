import { readStored, writeStored } from "#lib/utils/storage.ts";

const MAP_SIDEBAR_COLLAPSED_KEY = "map-sidebar-collapsed";

export function readStoredSidebarCollapsed(): boolean {
  return readStored(MAP_SIDEBAR_COLLAPSED_KEY) === "true";
}

export function writeStoredSidebarCollapsed(isCollapsed: boolean): void {
  writeStored(MAP_SIDEBAR_COLLAPSED_KEY, String(isCollapsed));
}
