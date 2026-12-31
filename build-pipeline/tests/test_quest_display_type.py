"""A quest's type follows from what it asks for, not only from its class."""

from pathlib import Path

import pytest

from compendium.db import create_database
from compendium.denormalizers.quests import display_type

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"


@pytest.mark.parametrize(
    ("objective", "remove_items", "expected"),
    [
        (None, 1, "Talk"),
        ("tracking", 1, "Talk"),
        ("item", 1, "Deliver"),
        ("item", 0, "Have"),
        ("withheld item", 1, "Deliver"),
    ],
)
def test_inventory_quest_without_items_is_a_talk_quest(
    tmp_path, objective, remove_items, expected
):
    conn = create_database(tmp_path / "test.db", SCHEMA_PATH)
    try:
        conn.execute(
            "INSERT INTO quests (id, name, quest_type, remove_items_on_complete) "
            "VALUES ('quest', 'Quest', 'gather_inventory', ?)",
            (remove_items,),
        )
        if objective == "tracking":
            conn.execute(
                "INSERT INTO quest_objectives (id, quest_id, ordinal, kind, role) "
                "VALUES ('o', 'quest', 0, 'location', 'tracking_location')"
            )
        elif objective:
            conn.execute(
                "INSERT INTO quest_objectives "
                "(id, quest_id, ordinal, kind, role, amount, withheld) "
                "VALUES ('o', 'quest', 0, 'item', 'inventory_primary', 1, ?)",
                (int(objective == "withheld item"),),
            )

        display_type.run(conn)

        assert conn.execute("SELECT display_type FROM quests").fetchone() == (expected,)
    finally:
        conn.close()
