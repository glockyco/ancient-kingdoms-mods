"""Summoned monsters and the level range of each monster."""

import sqlite3

from rich.console import Console

console = Console()


def run(conn: sqlite3.Connection) -> None:
    """Fill monster_summons from the published altars, skills and variants, then the
    level range of each monster from monster_ranges.
    """
    console.print("Denormalizing monster level ranges...")
    # Source: server-scripts/SummonSkillMonsters.cs:Apply — a summoned monster has the skill's level.
    # Source: server-scripts/Monster.cs:OnDeath — the monster that spawns on death has its prefab's level.
    # Source: server-scripts/LordVaelricVintage.cs:SpawnGoblet — the Spectral Goblet is an unchanged copy of its prefab, so it has the prefab's level.
    summons = conn.execute("""
        INSERT INTO monster_summons (monster_id, variant_id, source, level)
        SELECT DISTINCT json_extract(member.value, '$.monster_id'),
               json_extract(member.value, '$.variant_id'), 'altar',
               json_extract(member.value, '$.base_level')
        FROM altars a, json_each(a.waves) wave,
             json_each(wave.value, '$.monsters') member
        WHERE json_extract(member.value, '$.monster_id') IS NOT NULL
        UNION
        SELECT summoned_monster_id, summoned_variant_id, 'skill', summoned_monster_level
        FROM skills WHERE summoned_monster_id IS NOT NULL
        UNION
        SELECT child.monster_id, child.id, 'death', parent.on_death_level
        FROM monster_variants parent
        JOIN monster_variants child ON child.id = parent.on_death_variant_id
        UNION
        SELECT monster_id, id, 'boss', template_level
        FROM monster_variants WHERE template_level IS NOT NULL
    """).rowcount
    monsters = conn.execute("""
        UPDATE monsters SET level_min = r.level_min, level_max = r.level_max
        FROM monster_ranges r WHERE r.monster_id = monsters.id
    """).rowcount
    conn.commit()
    console.print(
        f"  [green]OK[/green] Found {summons} summoned creatures and the levels of {monsters} monsters"
    )
