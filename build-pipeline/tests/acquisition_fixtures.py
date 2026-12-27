"""Small native-shaped inputs for canonical acquisition outcome tests."""

import json
import sqlite3
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from compendium.db import create_database
from compendium.denormalizers.acquisition import STAGING_FAMILIES, _Normalizer
from compendium.models import (
    ItemData,
    MonsterData,
    MonsterVariantData,
    NpcData,
    QuestData,
)

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"


def database(tmp_path: Path) -> sqlite3.Connection:
    conn = create_database(tmp_path / "acquisition.db", SCHEMA_PATH)
    conn.execute("INSERT INTO zones(id,zone_id,name) VALUES('unknown',0,'Unknown')")
    conn.execute(
        "INSERT INTO zones(id,zone_id,name,is_dungeon,level_median) VALUES ('zone',1,'Zone',1,10)"
    )
    return conn


def item(identity: str, **fields) -> dict:
    return ItemData.model_validate(
        {
            "id": identity,
            "name": identity,
            "item_type": "general",
            "quality": 0,
            "item_level": 0,
            "primal_essence_value": None,
            **fields,
        }
    ).model_dump()


def _defaults(model: type[BaseModel]) -> dict[str, Any]:
    """Zero, false or empty for each field the model requires."""
    blank: dict[Any, Any] = {str: "", int: 0, float: 0.0, bool: False}
    return {
        name: blank.get(field.annotation, [])
        for name, field in model.model_fields.items()
        if field.is_required()
    }


def monster_definition(identity: str, **fields) -> dict:
    return {
        **_defaults(MonsterData),
        "id": identity,
        "name": identity,
        "type_name": "Monster",
        "class_name": "Warrior",
        "boss_fatecharm_id": None,
        "season": None,
        "does_respawn": True,
        **fields,
    }


def variant(monster_id: str, number: int = 1, **fields) -> dict:
    return {
        **_defaults(MonsterVariantData),
        "id": f"{monster_id}:{number}",
        "monster_id": monster_id,
        "health_multiplier": 1.0,
        "exp_multiplier": 1.0,
        "probability_drop_gold": 1.0,
        **fields,
    }


def monster(identity: str, **fields) -> dict:
    """A monster with one variant, whose values are in the same row."""
    shared = {k: v for k, v in fields.items() if k in MonsterData.model_fields}
    varying = {k: v for k, v in fields.items() if k in MonsterVariantData.model_fields}
    assert shared.keys() | varying.keys() == fields.keys()
    return {
        **MonsterVariantData.model_validate(variant(identity, **varying)).model_dump(),
        **MonsterData.model_validate(
            monster_definition(identity, **shared)
        ).model_dump(),
    }


def add_variants(conn: sqlite3.Connection) -> None:
    """Add the variant "<monster>:1" for every monster that has none."""
    conn.execute("""
        INSERT INTO monster_variants (id, monster_id, death_time, respawn_time, respawn_probability)
        SELECT id || ':1', id, 0, 0, 1 FROM monsters
        WHERE id NOT IN (SELECT monster_id FROM monster_variants)
    """)


def npc(identity: str, **fields) -> dict:
    return NpcData.model_validate(
        {"id": identity, "name": identity, "season": None, **fields}
    ).model_dump()


def quest(identity: str, **fields) -> dict:
    return QuestData.model_validate(
        {"id": identity, "name": identity, "quest_type": "general", **fields}
    ).model_dump()


def inputs(**families) -> dict:
    result: dict[str, list[dict[str, Any]]] = {
        family: [] for family in STAGING_FAMILIES
    }
    result["game_config"] = [
        {
            "special_items": {
                "max_level_reward": "cap_reward",
                "blessed_rune": "blessed",
                "primal_essence": "essence",
            },
            "seasons": [],
            "lockpicks_item_id": "lockpicks",
            "housing_catalog": [],
            "journal_fish_item_ids": [],
            "trash_fish_item_ids": [],
        }
    ]
    result.update(families)
    return result


def normalizer(conn: sqlite3.Connection, **families) -> _Normalizer:
    data = inputs(**families)
    for row in data["items"]:
        conn.execute(
            "INSERT INTO items(id,name,item_type,quality,is_key,has_gather_quest,is_quest_item) VALUES(?,?,?,?,?,?,?)",
            (
                row["id"],
                row["name"],
                row["item_type"],
                row["quality"],
                row["is_key"],
                row["has_gather_quest"],
                row["is_quest_item"],
            ),
        )
    for row in data["monsters"]:
        conn.execute(
            "INSERT INTO monsters(id,name) VALUES(?,?)", (row["id"], row["name"])
        )
    if not data["monster_variants"]:
        data["monster_variants"] = [
            {**row, "id": f"{row['id']}:1"} for row in data["monsters"]
        ]
    for row in data["monster_variants"]:
        conn.execute(
            "INSERT INTO monster_variants(id,monster_id,death_time,respawn_time,"
            "respawn_probability,on_death_level,on_death_variant_id) VALUES(?,?,0,0,1,?,?)",
            (
                row["id"],
                row["monster_id"],
                row.get("on_death_level"),
                row.get("on_death_variant_id"),
            ),
        )
    for row in data["npcs"]:
        conn.execute(
            "INSERT INTO npcs(id,name,roles) VALUES(?,?,?)",
            (row["id"], row["name"], json.dumps(row["roles"])),
        )
    for row in data["quests"]:
        conn.execute(
            "INSERT INTO quests(id,name,quest_type) VALUES(?,?,?)",
            (row["id"], row["name"], row["quest_type"]),
        )
    return _Normalizer(conn, data)


def stage(conn: sqlite3.Connection, data: dict) -> None:
    for family, rows in data.items():
        for index, row in enumerate(rows):
            identity = row.get("definition_key", row.get("id", str(index)))
            conn.execute(
                f'INSERT INTO "_acquisition_input_{family}"(id,payload) VALUES(?,?)',
                (identity, json.dumps(row)),
            )
