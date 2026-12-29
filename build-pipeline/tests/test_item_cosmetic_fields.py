import tempfile
import unittest
from pathlib import Path

from export_rows import export_json

from compendium.db import create_database
from compendium.loaders.core import load_items
from compendium.models import ItemData

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"


def seed_required_foreign_keys(conn):
    conn.execute(
        """
        INSERT INTO zones (id, zone_id, name)
        VALUES ('unknown', 0, 'Unknown')
        """
    )


class ItemCosmeticFieldTests(unittest.TestCase):
    def test_load_items_excludes_private_comments(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            export_dir = root / "exported-data"
            export_dir.mkdir(parents=True)
            (export_dir / "items.json").write_text(
                export_json(
                    ItemData,
                    [
                        {
                            "id": "soul_ember",
                            "name": "Soul Ember",
                            "item_type": "general",
                            "quality": 2,
                            "item_level": 0,
                            "primal_essence_value": None,
                            "tooltip": "Glowing fragments from defeated bosses.",
                            "comments": "Used to buy skins in Skin Vendor",
                        }
                    ],
                ),
                encoding="utf-8",
            )

            conn = create_database(root / "test.db", SCHEMA_PATH)
            seed_required_foreign_keys(conn)
            try:
                load_items(conn, export_dir)

                fields = {row[1] for row in conn.execute("PRAGMA table_info(items)")}
                self.assertNotIn("comments", fields)
                self.assertEqual(
                    conn.execute("SELECT name FROM items").fetchall(), [("Soul Ember",)]
                )
                self.assertNotIn(b"Used to buy skins", conn.serialize())
            finally:
                conn.close()

    def test_load_items_preserves_authoritative_cosmetic_flags_and_costume_type(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            export_dir = root / "exported-data"
            export_dir.mkdir(parents=True)
            (export_dir / "items.json").write_text(
                export_json(
                    ItemData,
                    [
                        {
                            "id": "ornamentation_token",
                            "name": "Ornamentation Token",
                            "item_type": "relic",
                            "quality": 2,
                            "item_level": 0,
                            "primal_essence_value": None,
                            "is_ornamentation_token": True,
                        },
                        {
                            "id": "chef_hat",
                            "name": "Chef Hat",
                            "item_type": "costume",
                            "quality": 0,
                            "item_level": 0,
                            "primal_essence_value": None,
                            "slot": "Head",
                            "is_costume": True,
                        },
                    ],
                ),
                encoding="utf-8",
            )

            conn = create_database(root / "test.db", SCHEMA_PATH)
            seed_required_foreign_keys(conn)
            try:
                load_items(conn, export_dir)

                rows = conn.execute(
                    """
                    SELECT id, item_type, is_costume, is_ornamentation_token
                    FROM items
                    ORDER BY id
                    """
                ).fetchall()
            finally:
                conn.close()

        self.assertEqual(
            rows,
            [
                ("chef_hat", "costume", 1, 0),
                ("ornamentation_token", "relic", 0, 1),
            ],
        )


if __name__ == "__main__":
    unittest.main()
