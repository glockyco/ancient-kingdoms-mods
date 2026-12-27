"""Configured event levels survive without invented world placements."""

import json
from pathlib import Path

from compendium.db import create_database
from compendium.denormalizers.monsters import levels

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"


def test_altar_and_authored_levels_share_range_without_creating_spawn_rows(tmp_path):
    conn = create_database(tmp_path / "levels.db", SCHEMA_PATH)
    try:
        conn.executescript("""
            INSERT INTO zones (id, zone_id, name) VALUES ('world', 1, 'World');
            INSERT INTO skills (id, name, skill_type, summoned_monster_id, summoned_variant_id, summoned_monster_level)
            VALUES ('call', 'Call', 'summon_monsters', 'boss', 'boss:1', 70),
                   ('howl', 'Howl', 'summon_monsters', 'wolf', 'wolf:1', 30);
            INSERT INTO monsters (id, name) VALUES
                ('boss', 'Boss'), ('goblet', 'Goblet'), ('remnant', 'Remnant'), ('wolf', 'Wolf');
            INSERT INTO monster_variants
                (id, monster_id, template_level, on_death_variant_id, on_death_level,
                 health_base, health_per_level, death_time, respawn_time, respawn_probability)
            VALUES ('boss:1', 'boss', NULL, 'remnant:1', 52, 100, 10, 0, 0, 1),
                   ('goblet:1', 'goblet', 12, NULL, NULL, 100, 0, 0, 0, 1),
                   ('remnant:1', 'remnant', NULL, NULL, NULL, 100, 0, 0, 0, 1),
                   ('wolf:1', 'wolf', NULL, NULL, NULL, 100, 0, 0, 0, 1);
            INSERT INTO monster_spawns (id, monster_id, variant_id, zone_id, level)
            VALUES ('authored', 'boss', 'boss:1', 'world', 25);
        """)
        conn.execute(
            "INSERT INTO altars (id, name, type, zone_id, waves) VALUES ('altar', 'Altar', 'forgotten', 'world', ?)",
            (
                json.dumps(
                    [
                        {
                            "wave_number": 1,
                            "monsters": [
                                {
                                    "monster_id": "boss",
                                    "variant_id": "boss:1",
                                    "base_level": 40,
                                }
                            ],
                        },
                        {
                            "wave_number": 2,
                            "monsters": [
                                {
                                    "monster_id": "boss",
                                    "variant_id": "boss:1",
                                    "base_level": 60,
                                }
                            ],
                        },
                    ]
                ),
            ),
        )

        levels.run(conn)

        assert conn.execute(
            "SELECT id, level_min, level_max FROM monsters ORDER BY id"
        ).fetchall() == [
            # The level 70 summon doesn't count, because the boss has a spawn.
            ("boss", 25, 60),
            ("goblet", 12, 12),
            ("remnant", 52, 52),
            ("wolf", 30, 30),
        ]
        assert conn.execute(
            "SELECT health_min, health_max FROM monster_ranges WHERE monster_id = 'boss'"
        ).fetchone() == (340, 690)
        assert conn.execute("SELECT id FROM monster_spawns").fetchall() == [
            ("authored",)
        ]
    finally:
        conn.close()
