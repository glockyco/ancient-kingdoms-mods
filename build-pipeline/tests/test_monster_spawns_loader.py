"""Monsters with the same name keep their own values."""

from pathlib import Path

import pytest
from acquisition_fixtures import monster_definition, variant
from export_rows import export_json
from pydantic import BaseModel, ValidationError

from compendium.db import create_database
from compendium.loaders.catalog import DATASETS, LoadContext, load_dataset
from compendium.models import MonsterData, MonsterSpawnData, MonsterVariantData

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"
MONSTER_DATASETS = (
    "monsters",
    "monster_variants",
    "monster_spawns",
    "monster_variant_skills",
)

MODELS: dict[str, type[BaseModel]] = {
    "monsters": MonsterData,
    "monster_variants": MonsterVariantData,
    "monster_spawns": MonsterSpawnData,
}


def spawn(identity: str, variant_id: str, **fields) -> dict:
    return {
        "id": identity,
        "monster_id": "puffling",
        "variant_id": variant_id,
        "zone_id": "zone",
        "position": {"x": 0, "y": 0, "z": 0},
        "level": 1,
        "loot_zone_number": 1,
        "move_probability": 0.0,
        "move_distance": 0.0,
        "is_patrolling": False,
        "patrol_waypoints": [],
        **fields,
    }


def load(tmp_path, spawns: list[dict]):
    files = {
        "monsters": [monster_definition("puffling"), monster_definition("goblet")],
        "monster_variants": [
            variant(
                "puffling",
                health_base=100,
                health_per_level=10,
                defense_base=1000,
                accuracy_base=0.9,
                accuracy_per_level=0.1,
                respawn_time=270,
                skill_ids=["bite", "azure"],
            ),
            variant("puffling", 2, health_base=500, skill_ids=["bite", "red"]),
            variant("goblet", template_level=3, health_base=50),
        ],
        "monster_spawns": spawns,
    }
    for name, rows in files.items():
        (tmp_path / f"{name}.json").write_text(export_json(MODELS[name], rows))
    conn = create_database(tmp_path / "test.db", SCHEMA_PATH)
    conn.execute("INSERT INTO zones (id, zone_id, name) VALUES ('zone', 1, 'Zone')")
    conn.executemany(
        "INSERT INTO skills (id, name, skill_type) VALUES (?, ?, 'attack')",
        [(skill, skill) for skill in ("bite", "azure", "red")],
    )
    context = LoadContext(conn, tmp_path, tmp_path)
    for dataset in DATASETS:
        if dataset.id in MONSTER_DATASETS:
            load_dataset(context, dataset)
    return conn


@pytest.mark.parametrize(
    "field", ["death_time", "respawn_time", "skill_ids", "exp_multiplier"]
)
def test_an_export_without_a_variant_value_is_refused(field):
    stale = variant("puffling")
    del stale[field]
    with pytest.raises(ValidationError, match=field):
        MonsterVariantData.model_validate(stale)


def test_each_creature_has_the_values_of_its_variant_at_its_level(tmp_path):
    conn = load(
        tmp_path,
        [spawn("one", "puffling:1", level=3), spawn("two", "puffling:2")],
    )
    try:
        assert conn.execute(
            "SELECT spawn_id, level, health, accuracy, block_chance, respawn_time "
            "FROM monster_creatures ORDER BY spawn_id"
        ).fetchall() == [("one", 3, 120, 1.0, 0.1, 270), ("two", 1, 500, 0, 0, 0)]
        assert conn.execute(
            "SELECT health_min, health_max FROM monster_ranges"
        ).fetchall() == [(120, 500)]
        assert conn.execute(
            "SELECT variant_id, skill_index, skill_id FROM monster_variant_skills "
            "ORDER BY variant_id, skill_index"
        ).fetchall() == [
            ("puffling:1", 0, "bite"),
            ("puffling:1", 1, "azure"),
            ("puffling:2", 0, "bite"),
            ("puffling:2", 1, "red"),
        ]
    finally:
        conn.close()


def test_a_creature_with_a_variant_of_another_monster_is_refused(tmp_path):
    with pytest.raises(ValueError, match="spawn one.*puffling.*goblet:1"):
        load(tmp_path, [spawn("one", "goblet:1")])
