import json
import tempfile
import unittest
from pathlib import Path

from export_rows import export_json

from compendium.db import create_database
from compendium.loaders.core import load_gather_items
from compendium.models import GatherItemData

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"


class GatherItemsLoaderTests(unittest.TestCase):
    def test_load_gather_items_preserves_fishing_spot_flag_and_spawns(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            export_dir = root / "exported-data"
            export_dir.mkdir(parents=True)
            (export_dir / "gather_items.json").write_text(
                export_json(
                    GatherItemData,
                    [
                        {
                            "id": "lake_fishing_spot_elven_10_20",
                            "name": "Lake Fishing Spot",
                            "resource_id": "lake_fishing_spot",
                            "zone_id": "elven_kingdom",
                            "sub_zone_id": "elven_lake",
                            "position": {"x": 10, "y": 20, "z": 0},
                            "is_fishing_spot": True,
                            "level": 2,
                            "tool_required_id": "basic_fishing_rod",
                            "spawn_ready": True,
                            "random_drops": [
                                {"item_id": "golden_stripe_eel", "rate": 0.25},
                                {"item_id": "river_carp", "rate": 0.75},
                            ],
                        }
                    ],
                ),
                encoding="utf-8",
            )

            conn = create_database(root / "test.db", SCHEMA_PATH)
            conn.execute(
                "INSERT INTO zones (id, zone_id, name) VALUES ('elven_kingdom', 1, 'Elven Kingdom')"
            )
            conn.execute(
                "INSERT INTO zone_triggers (id, name, zone_id) VALUES ('elven_lake', 'Lake', 1)"
            )
            conn.execute(
                "INSERT INTO items (id, name, travel_zone_id) VALUES ('golden_stripe_eel', 'Golden Stripe Eel', NULL)"
            )
            conn.execute(
                "INSERT INTO items (id, name, travel_zone_id) VALUES ('river_carp', 'River Carp', NULL)"
            )
            conn.execute(
                "INSERT INTO items (id, name, travel_zone_id) VALUES ('basic_fishing_rod', 'Basic Fishing Rod', NULL)"
            )
            try:
                load_gather_items(conn, export_dir)
                resource = conn.execute(
                    """
                    SELECT id, name, is_fishing_spot, level, tool_required_id
                    FROM gathering_resources
                    WHERE id = 'lake_fishing_spot'
                    """
                ).fetchone()
                spawn = conn.execute(
                    """
                    SELECT resource_id, zone_id, sub_zone_id, position_x, position_y
                    FROM gathering_resource_spawns
                    WHERE id = 'lake_fishing_spot_elven_10_20'
                    """
                ).fetchone()
                payload = conn.execute(
                    "SELECT payload FROM _acquisition_input_gathering WHERE id=?",
                    ("lake_fishing_spot_elven_10_20",),
                ).fetchone()[0]
                drops = json.loads(payload)["random_drops"]
            finally:
                conn.close()

        self.assertEqual(
            resource,
            ("lake_fishing_spot", "Lake Fishing Spot", 1, 2, "basic_fishing_rod"),
        )
        self.assertEqual(
            spawn,
            ("lake_fishing_spot", "elven_kingdom", "elven_lake", 10, 20),
        )
        self.assertEqual(
            drops,
            [
                {"item_id": "golden_stripe_eel", "rate": 0.25},
                {"item_id": "river_carp", "rate": 0.75},
            ],
        )

    def test_load_gather_items_keeps_fishing_spots_with_different_drop_pools_separate(
        self,
    ):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            export_dir = root / "exported-data"
            export_dir.mkdir(parents=True)
            (export_dir / "gather_items.json").write_text(
                export_json(
                    GatherItemData,
                    [
                        {
                            "id": "calm_fishing_spot_lone_lands_10_20",
                            "name": "Calm Fishing Spot",
                            "resource_id": "calm_fishing_spot_826f6bc9",
                            "zone_id": "the_lone-lands",
                            "position": {"x": 10, "y": 20, "z": 0},
                            "is_fishing_spot": True,
                            "level": 0,
                            "random_drops": [
                                {"item_id": "ironjaw_catfish", "rate": 0.5},
                                {"item_id": "driftscale_catfish", "rate": 0.25},
                                {"item_id": "silverplate_stingray", "rate": 0.1},
                            ],
                        },
                        {
                            "id": "calm_fishing_spot_crescent_coast_30_40",
                            "name": "Calm Fishing Spot",
                            "resource_id": "calm_fishing_spot_3ab961e4",
                            "zone_id": "crescent_coast",
                            "position": {"x": 30, "y": 40, "z": 0},
                            "is_fishing_spot": True,
                            "level": 0,
                            "random_drops": [
                                {"item_id": "blue_dartfish", "rate": 0.5},
                                {"item_id": "rosefin_guppy", "rate": 0.25},
                                {"item_id": "sandstripe_loach", "rate": 0.1},
                            ],
                        },
                    ],
                ),
                encoding="utf-8",
            )

            conn = create_database(root / "test.db", SCHEMA_PATH)
            for zone_index, zone_id in enumerate(
                ("the_lone-lands", "crescent_coast"), start=1
            ):
                conn.execute(
                    "INSERT INTO zones (id, zone_id, name) VALUES (?, ?, ?)",
                    (zone_id, zone_index, zone_id),
                )
            for item_id in (
                "ironjaw_catfish",
                "driftscale_catfish",
                "silverplate_stingray",
                "blue_dartfish",
                "rosefin_guppy",
                "sandstripe_loach",
            ):
                conn.execute(
                    "INSERT INTO items (id, name, travel_zone_id) VALUES (?, ?, NULL)",
                    (item_id, item_id),
                )
            try:
                load_gather_items(conn, export_dir)
                resources = conn.execute(
                    """
                    SELECT id, name
                    FROM gathering_resources
                    WHERE name = 'Calm Fishing Spot'
                    ORDER BY id
                    """
                ).fetchall()
                ironjaw_sources = conn.execute(
                    """
                    SELECT json_extract(input.payload,'$.name'),
                           json_extract(input.payload,'$.zone_id')
                    FROM _acquisition_input_gathering input,
                         json_each(input.payload,'$.random_drops') drop_entry
                    WHERE json_extract(drop_entry.value,'$.item_id')='ironjaw_catfish'
                    """
                ).fetchall()
            finally:
                conn.close()

        self.assertEqual(len(resources), 2)
        self.assertEqual(ironjaw_sources, [("Calm Fishing Spot", "the_lone-lands")])

    def test_load_gather_items_deduplicates_by_exported_resource_id_and_links_spawns(
        self,
    ):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            export_dir = root / "exported-data"
            export_dir.mkdir(parents=True)
            (export_dir / "gather_items.json").write_text(
                export_json(
                    GatherItemData,
                    [
                        {
                            "id": "iron_ore",
                            "name": "Iron Ore",
                            "resource_id": "ore_canonical",
                            "is_template": True,
                            "is_mineral": True,
                            "level": 1,
                        },
                        {
                            "id": "iron_ore_green_fields_4_5",
                            "name": "Iron Ore",
                            "resource_id": "ore_canonical",
                            "zone_id": "green_fields",
                            "position": {"x": 4, "y": 5, "z": 0},
                            "is_mineral": True,
                            "level": 1,
                        },
                    ],
                ),
                encoding="utf-8",
            )

            conn = create_database(root / "test.db", SCHEMA_PATH)
            conn.execute(
                "INSERT INTO zones (id, zone_id, name) VALUES ('green_fields', 1, 'Green Fields')"
            )
            try:
                load_gather_items(conn, export_dir)
                resources = conn.execute(
                    "SELECT id, name, level FROM gathering_resources"
                ).fetchall()
                spawns = conn.execute(
                    "SELECT id, resource_id, zone_id FROM gathering_resource_spawns"
                ).fetchall()
            finally:
                conn.close()

        self.assertEqual(resources, [("ore_canonical", "Iron Ore", 1)])
        self.assertEqual(
            spawns,
            [("iron_ore_green_fields_4_5", "ore_canonical", "green_fields")],
        )

    def test_load_gather_items_rejects_resource_id_definition_conflicts(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            export_dir = root / "exported-data"
            export_dir.mkdir(parents=True)
            (export_dir / "gather_items.json").write_text(
                export_json(
                    GatherItemData,
                    [
                        {
                            "id": "one",
                            "name": "Iron Ore",
                            "resource_id": "ore_canonical",
                            "level": 1,
                        },
                        {
                            "id": "two",
                            "name": "Iron Ore",
                            "resource_id": "ore_canonical",
                            "level": 2,
                        },
                    ],
                ),
                encoding="utf-8",
            )

            conn = create_database(root / "test.db", SCHEMA_PATH)
            try:
                with self.assertRaisesRegex(
                    ValueError, "different names, levels, or drop pools"
                ):
                    load_gather_items(conn, export_dir)
            finally:
                conn.close()

    def test_a_shared_value_that_differs_between_plants_is_refused(self):
        def plant(identity, **fields):
            return {
                "id": identity,
                "name": "Lily",
                "resource_id": "lily",
                "zone_id": "forest",
                "position": {"x": 1, "y": 1, "z": 0},
                "is_plant": True,
                "item_reward_amount": 2,
                **fields,
            }

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            conn = create_database(root / "test.db", SCHEMA_PATH)
            self.addCleanup(conn.close)
            conn.execute(
                "INSERT INTO zones (id, zone_id, name) VALUES ('forest', 1, 'F')"
            )
            # The amount may differ between plants. The prefab is ignored because the plant has spawns.
            rows = [
                plant("one"),
                plant("two", item_reward_amount=4),
                plant(
                    "template",
                    is_template=True,
                    zone_id=None,
                    position=None,
                    respawn_time=9,
                ),
            ]
            (root / "gather_items.json").write_text(export_json(GatherItemData, rows))
            load_gather_items(conn, root)
            self.assertEqual(
                conn.execute(
                    "SELECT id, respawn_time FROM gathering_resources"
                ).fetchall(),
                [("lily", 0)],
            )

            for table in (
                "_acquisition_input_gathering",
                "gathering_resource_spawns",
                "gathering_resources",
            ):
                conn.execute(f"DELETE FROM {table}")
            rows.append(plant("three", respawn_time=60, description="Rare"))
            (root / "gather_items.json").write_text(export_json(GatherItemData, rows))
            with self.assertRaisesRegex(
                ValueError,
                "lily.respawn_time: 0.0 at one, 60.0 at three\nlily.description",
            ):
                load_gather_items(conn, root)


if __name__ == "__main__":
    unittest.main()
