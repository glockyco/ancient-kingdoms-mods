import json
from pathlib import Path

import pytest
from acquisition_fixtures import add_variants

from compendium.db import create_database
from compendium.loaders import DATASETS, LoadContext, load_dataset

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"
TRIAL_DATASET = next(
    dataset for dataset in DATASETS if dataset.id == "trial_of_the_ancients"
)


def _wave(number: int, *monsters: tuple[str, int]) -> dict:
    return {
        "wave_number": number,
        "seconds_to_complete_wave": 60,
        "monsters": [
            {
                "monster_id": monster_id,
                "variant_id": f"{monster_id}:1",
                "monster_name": monster_id,
                "base_level": level,
                "loot_zone_number": 0,
                "spawn_location": {"x": 460, "y": 180, "z": 0},
            }
            for monster_id, level in monsters
        ],
    }


def _load(tmp_path: Path, waves: list[dict]):
    (tmp_path / "trial_of_the_ancients.json").write_text(
        json.dumps(
            {
                "zone_id": "grove",
                "start_delay_seconds": 30,
                "health_multiplier": 0.9,
                "waves": waves,
            }
        )
    )
    conn = create_database(tmp_path / "test.db", SCHEMA_PATH)
    conn.execute("INSERT INTO zones (id, zone_id, name) VALUES ('grove', 17, 'Grove')")
    conn.executemany(
        "INSERT INTO monsters (id, name) VALUES (?, ?)",
        [("earth", "Earth"), ("water", "Water")],
    )
    add_variants(conn)
    load_dataset(LoadContext(conn, tmp_path, tmp_path), TRIAL_DATASET)
    return conn


def test_each_wave_keeps_its_time_and_its_monsters_in_order(tmp_path):
    conn = _load(
        tmp_path, [_wave(0, ("earth", 35), ("earth", 34)), _wave(1, ("water", 36))]
    )
    try:
        assert conn.execute(
            "SELECT zone_id, start_delay_seconds, health_multiplier FROM ancients_trial"
        ).fetchall() == [("grove", 30, 0.9)]
        assert conn.execute(
            "SELECT w.wave_number, w.seconds_to_complete, m.monster_id, m.variant_id, m.level "
            "FROM ancients_trial_waves w JOIN ancients_trial_monsters m USING (trial_id, wave_number) "
            "ORDER BY w.wave_number, m.ordinal"
        ).fetchall() == [
            (0, 60, "earth", "earth:1", 35),
            (0, 60, "earth", "earth:1", 34),
            (1, 60, "water", "water:1", 36),
        ]
    finally:
        conn.close()


def test_a_wave_without_monsters_is_refused(tmp_path):
    with pytest.raises(ValueError, match="monsters"):
        _load(tmp_path, [_wave(0)])
