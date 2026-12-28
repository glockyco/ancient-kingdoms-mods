import sqlite3
import unittest

from compendium.redactions.config import (
    RedactionConfig,
    UnmatchedRedaction,
    require_matches,
)


class RequireMatchesTests(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.addCleanup(self.conn.close)
        for table in ("items", "skills", "monsters", "quests", "npcs", "zones"):
            self.conn.execute(f"CREATE TABLE {table} (id TEXT PRIMARY KEY)")
        self.conn.execute("INSERT INTO npcs VALUES ('hidden_npc')")
        self.conn.execute("INSERT INTO zones VALUES ('temple')")

    def test_rules_that_name_existing_ids_pass(self):
        require_matches(
            self.conn,
            RedactionConfig(
                exclude_entity_ids={"hidden_npc"},
                suppress_position_zone_ids={"temple"},
            ),
        )

    def test_every_unmatched_id_is_named_with_its_rule(self):
        # An NPC's ID in a rule for zones matches nothing either.
        with self.assertRaises(UnmatchedRedaction) as raised:
            require_matches(
                self.conn,
                RedactionConfig(
                    exclude_entity_ids={"hidden_npc", "renamed_npc"},
                    exclude_zone_ids={"hidden_npc"},
                    hide_crafting_item_ids={"gone_blade"},
                ),
            )
        message = str(raised.exception)
        self.assertIn("entities.exclude: renamed_npc", message)
        self.assertIn("zones.exclude_unreleased: hidden_npc", message)
        self.assertIn("items.hide_crafting: gone_blade", message)
        self.assertNotIn("entities.exclude: hidden_npc", message)


if __name__ == "__main__":
    unittest.main()
