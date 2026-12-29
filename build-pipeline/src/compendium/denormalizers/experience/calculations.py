"""Experience calculations denormalizer.

Computes pre-computed EXP values for monsters, zones and gathering resources
based on game formulas from server-scripts.

Source references:
- Source: server-scripts/Monster.cs:CalculateRewardExp — CalculateRewardExp (monster EXP)
- Source: server-scripts/ZoneTrigger.cs:NewZoneDiscovered — zone discovery EXP
- Source: server-scripts/GatherItem.cs:OnInteractServer — gathering EXP by tier
"""

import sqlite3

from rich.console import Console

console = Console()

# Source: server-scripts/ZoneTrigger.cs:NewZoneDiscovered — discovery checks the trigger name.
CITY_NAMES = {
    "Alaenanore Village",
    "Thogh Maldur",
    "Milldenn",
    "Bonebreach",
    "Felarii Village",
}
DISCOVERY_EXP_DUNGEON = 150
DISCOVERY_EXP_CITY = 10
DISCOVERY_EXP_REGULAR = 25

# Gathering EXP by resource level
GATHERING_EXP_BY_LEVEL = {
    0: 15,
    1: 150,
    2: 750,
    3: 4000,
    4: 10000,
}
GATHERING_EXP_DEFAULT = 15


def calculate_monster_base_exp(
    level: int,
    health: int,
    is_boss: bool,
    is_elite: bool,
    no_aggro: bool,
    exp_multiplier: float,
) -> int:
    """Calculate base EXP reward for killing a monster.

    This is the base value before level difference scaling is applied.

    Args:
        level: Monster level
        health: Monster max health
        is_boss: Whether monster is a boss
        is_elite: Whether monster is elite
        no_aggro: Whether monster is passive (no_aggro_monster)
        exp_multiplier: Monster's exp_multiplier field

    Returns:
        Base EXP reward (integer)
    """
    # Base formula varies by level
    if level <= 40:
        base = 15.0 * (1.12 ** (level - 1))
    else:
        base = 15.0 * (1.12**39) * (1.07 ** (level - 40))

    # Type multipliers (mutually exclusive in order)
    if is_boss:
        base *= 5.0
    elif is_elite:
        base *= 3.0
    elif no_aggro:
        base *= 0.5

    # Health bonus
    if health > 100000:
        bonus_pct = 10.0 + ((health - 100000) / 5000) * 0.01
        base += base * bonus_pct
    else:
        base += base * (health / 1000.0) * 0.1

    # Apply monster's exp_multiplier
    base *= exp_multiplier

    return round(base)


def get_discovery_exp(area_name: str, is_dungeon: bool) -> int:
    """Get discovery EXP from the area's name and its parent dungeon flag."""
    if is_dungeon:
        return DISCOVERY_EXP_DUNGEON
    if area_name in CITY_NAMES:
        return DISCOVERY_EXP_CITY
    return DISCOVERY_EXP_REGULAR


def get_gathering_exp(level: int) -> int:
    """Get EXP reward for gathering a resource.

    Source: server-scripts/GatherItem.cs:OnInteractServer — gathering EXP by tier.

    Args:
        level: Resource level (0-4)

    Returns:
        Gathering EXP reward
    """
    return GATHERING_EXP_BY_LEVEL.get(level, GATHERING_EXP_DEFAULT)


def run(conn: sqlite3.Connection) -> None:
    """Update monster and discovery experience after redaction.

    Args:
        conn: Database connection
    """
    console.print("Calculating experience values...")
    cursor = conn.cursor()

    # Monsters with the same name can give different XP, so each spawn gets its own value.
    for table in ("monster_spawns", "monster_summons"):
        rewards = [
            (
                calculate_monster_base_exp(
                    level, health, bool(boss), bool(elite), bool(no_aggro), multiplier
                ),
                variant_id,
                level,
            )
            for variant_id, level, health, boss, elite, no_aggro, multiplier in cursor.execute(f"""
                SELECT DISTINCT c.variant_id, c.level, c.health,
                       m.is_boss, m.is_elite, m.no_aggro_monster, c.exp_multiplier
                FROM monster_creatures c JOIN monsters m ON m.id = c.monster_id
                WHERE (c.source = 'spawn') = {int(table == "monster_spawns")}
            """).fetchall()
        ]
        cursor.executemany(
            f"UPDATE {table} SET base_exp = ? WHERE variant_id = ? AND level = ?",
            rewards,
        )
    console.print("  [green]OK[/green] Calculated base_exp for every creature")

    # Parent zones and their named trigger areas use the same discovery rule.
    cursor.execute("SELECT id, name, is_dungeon FROM zones")
    zones = cursor.fetchall()

    zone_count = 0
    for zone_id, name, is_dungeon in zones:
        discovery_exp = get_discovery_exp(name, bool(is_dungeon))
        cursor.execute(
            "UPDATE zones SET discovery_exp = ? WHERE id = ?",
            (discovery_exp, zone_id),
        )
        zone_count += 1

    console.print(
        f"  [green]OK[/green] Calculated discovery_exp for {zone_count} zones"
    )

    areas = cursor.execute("""
        SELECT t.id, t.name, z.is_dungeon
        FROM zone_triggers t JOIN zones z ON z.zone_id = t.zone_id
    """).fetchall()
    cursor.executemany(
        "UPDATE zone_triggers SET discovery_exp = ? WHERE id = ?",
        [
            (get_discovery_exp(name, bool(is_dungeon)), area_id)
            for area_id, name, is_dungeon in areas
        ],
    )

    conn.commit()


def run_gathering(conn: sqlite3.Connection) -> None:
    """Derive definition XP from canonical primary outputs before withholding."""
    # Source: server-scripts/GatherItem.cs:OnInteractServer,OnInteractFishServer — a quest-only primary reward gives no gathering XP. Fishing XP has no such gate.
    resources = {
        row[0]: row[1:]
        for row in conn.execute("""
            SELECT id, level, is_plant, is_mineral, is_radiant_spark, is_fishing_spot
            FROM gathering_resources
        """)
    }
    variants: dict[str, dict[str, set[bool | None]]] = {}
    for resource_id, method_id, quest_item, withheld in conn.execute("""
        SELECT d.resource_id, d.id, i.is_quest_item, o.withheld
        FROM acquisition_resource_details d
        LEFT JOIN acquisition_outputs o ON o.method_id = d.id
            AND o.resource_kind = 'item'
            AND o.yield_rule IN ('extra_gather', 'radiant', 'uniform_inclusive')
        LEFT JOIN items i ON i.id = o.item_id
    """):
        flags = variants.setdefault(resource_id, {}).setdefault(method_id, set())
        flags.add(None if withheld else bool(quest_item))
    for resource_id, (level, plant, mineral, spark, fishing) in resources.items():
        methods = variants.get(resource_id)
        if not methods:
            raise ValueError(
                f"Gathering resource {resource_id}: missing canonical method"
            )
        outcomes: set[int | None] = set()
        for flags in methods.values():
            if fishing:
                outcomes.add(get_gathering_exp(level))
            elif not (plant or mineral or spark) or True in flags:
                outcomes.add(0)
            elif None in flags:
                outcomes.add(None)
            else:
                outcomes.add(get_gathering_exp(level))
        amount = next(iter(outcomes)) if len(outcomes) == 1 else None
        conn.execute(
            "UPDATE gathering_resources SET gathering_exp = ? WHERE id = ?",
            (amount, resource_id),
        )
