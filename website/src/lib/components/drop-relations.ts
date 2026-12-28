import type { ColumnDef } from "./ui/data-table/index.ts";
import type { MonsterDrop } from "#lib/types/monsters.ts";
import type { MonsterSource } from "#lib/types/item-sources.ts";

type SourceChance = Pick<MonsterSource, "drop_rate" | "per_kill_chance">;
type LootChance = Pick<MonsterDrop, "rate" | "per_kill_chance">;

// An explicit per-kill value includes zero. A missing monster rate stays unknown.
export function dropChance(row: SourceChance): number;
export function dropChance(row: LootChance): number | null;
export function dropChance(row: SourceChance | LootChance) {
  return row.per_kill_chance ?? ("drop_rate" in row ? row.drop_rate : row.rate);
}

export function sourceColumns<
  Row extends SourceChance &
    Pick<MonsterSource, "monster_level_min" | "monster_name">,
>(
  zone: ColumnDef<Row>,
  textWidth: number,
  numberWidth: number,
): ColumnDef<Row>[] {
  return [
    // The type icon has its own column, because two icons before a name read as one cluster.
    { id: "type", header: "", size: 40, enableSorting: false },
    {
      accessorKey: "monster_name",
      header: "Monster",
      minSize: textWidth,
    },

    {
      id: "chance",
      accessorFn: dropChance,
      header: "Chance",
      size: numberWidth,
    },

    {
      id: "level",
      accessorFn: (drop) => drop.monster_level_min,
      header: "Level",
      size: numberWidth,
    },
    zone,
  ];
}

export function lootRelation(
  drops: readonly Pick<
    MonsterDrop,
    "note" | "per_kill_chance_with_fatecharm"
  >[],
  showBestiary: boolean,
  hasFatecharms: boolean,
) {
  const hasFatecharmChances =
    hasFatecharms &&
    drops.some((drop) => drop.per_kill_chance_with_fatecharm !== undefined);
  const cols: ColumnDef<MonsterDrop>[] = [];

  if (showBestiary) {
    // Hidden, because it only sorts. A visible first column would push the
    // drop chance off the screen on phones.
    cols.push({
      accessorKey: "is_bestiary",
      header: "",
      size: 50,
      enableSorting: true,
    });
  }

  cols.push({
    accessorKey: "item_name",
    header: "Item",
    minSize: 350,
  });

  if (drops.some((drop) => drop.note)) {
    cols.push({
      accessorKey: "note",
      header: "Note",
      size: 280,
      meta: { wrap: true },
    });
  }

  cols.push({
    id: "rate",
    accessorFn: dropChance,
    header: "Drop Chance",
    size: 160,
    meta: { phoneWidth: 128 },
  });
  if (hasFatecharmChances) {
    cols.push({
      accessorKey: "per_kill_chance_with_fatecharm",
      header: "With Fatecharm",
      size: 190,
    });
  }
  cols.push({
    accessorKey: "quality",
    header: "Quality",
    enableHiding: false,
  });

  return { columns: cols, hasFatecharmChances };
}

/** Chance of at least one drop across independent kills with unchanged odds. */
export function repeatedDrop(rate: number, kills: number) {
  if (
    !Number.isInteger(kills) ||
    kills < 1 ||
    kills > 999999 ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 1
  )
    return null;
  return -Math.expm1(kills * Math.log1p(-rate));
}
