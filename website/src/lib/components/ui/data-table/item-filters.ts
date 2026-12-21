import type { ColumnFiltersState } from "@tanstack/table-core";
import { ALL_STAT_KEYS } from "#lib/constants/stats.ts";

const selectable = new Set(ALL_STAT_KEYS);

// Shared URLs and saved preferences can outlive a stat field. Validate before
// constructing columns, resolving their labels or asking the worker for counts.
export function restoreItemFilters(
  filters: ColumnFiltersState,
): ColumnFiltersState {
  const restored: ColumnFiltersState = [];
  let hasStats = false;
  for (const filter of filters) {
    if (filter.id !== "stats") {
      restored.push(filter);
      continue;
    }
    const value = filter.value;
    if (
      hasStats ||
      !value ||
      typeof value !== "object" ||
      !("mode" in value) ||
      (value.mode !== "all" && value.mode !== "any") ||
      !("stats" in value) ||
      !Array.isArray(value.stats)
    )
      continue;
    const stats = [
      ...new Set(
        value.stats.filter(
          (key): key is string =>
            typeof key === "string" && selectable.has(key),
        ),
      ),
    ];
    if (!stats.length && value.stats.length) continue;
    restored.push({ id: "stats", value: { stats, mode: value.mode } });
    hasStats = true;
  }
  return restored;
}
