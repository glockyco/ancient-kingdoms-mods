import tempfile
import unittest
from pathlib import Path

from acquisition_fixtures import add_variants

from compendium.db import create_database
from compendium.redactions import closure
from compendium.redactions.config import RedactionConfig

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema.sql"

PUBLISHED = "northern_wastes"
REDACTED = "old_valorath"


class ReachabilityTestCase(unittest.TestCase):
    """Fixtures for deciding what a zone removal takes with it."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.conn = create_database(Path(self.tmp.name) / "test.db", SCHEMA_PATH)
        self.addCleanup(self.conn.close)
        self.conn.executemany(
            "INSERT INTO zones (id, zone_id, name) VALUES (?, ?, ?)",
            [(PUBLISHED, 22, "Northern Wastes"), (REDACTED, 25, "Old Valorath")],
        )
        self.conn.commit()

    def _monster(self, monster_id, *zones):
        self.conn.execute(
            "INSERT INTO monsters (id, name) VALUES (?, ?)", (monster_id, monster_id)
        )
        add_variants(self.conn)
        for zone in zones:
            self.conn.execute(
                "INSERT INTO monster_spawns (id, monster_id, variant_id, zone_id) VALUES (?1, ?2, ?2 || ':1', ?3)",
                (f"{monster_id}_{zone}", monster_id, zone),
            )
        self.conn.commit()

    def _dropped_by(self, item_id, monster_id, zone):
        """Give an item a public source, so it is live rather than unconnected."""
        self._monster(monster_id, zone)
        self._loot(monster_id, item_id)
        self.conn.commit()

    def _loot(self, monster_id, item_id):
        pool_id = f"{monster_id}_loot"
        self.conn.execute(
            "INSERT INTO loot_pools(id,kind) VALUES (?,'monster')", (pool_id,)
        )
        self.conn.execute(
            "UPDATE monster_variants SET loot_pool_id=? WHERE monster_id=?",
            (pool_id, monster_id),
        )
        self.conn.execute(
            "INSERT INTO loot_pool_entries(id,pool_id,ordinal,item_id,resolution,probability,"
            "duplicate_group,counts_equipment,guaranteed_equipment_candidate,quest_gate,"
            "scales_with_treasure_hunter) VALUES (?,?,0,?,'direct',0.1,0,0,0,'none',1)",
            (f"{pool_id}_entry", pool_id, item_id),
        )

    def _item(self, item_id, **columns):
        columns.setdefault("travel_zone_id", None)
        names = ", ".join(["id", "name", *columns])
        marks = ", ".join(["?"] * (2 + len(columns)))
        self.conn.execute(
            f"INSERT INTO items ({names}) VALUES ({marks})",
            (item_id, item_id, *columns.values()),
        )
        self.conn.commit()

    def _skill(self, skill_id):
        self.conn.execute(
            "INSERT INTO skills (id, name, skill_type) VALUES (?, ?, 'attack')",
            (skill_id, skill_id),
        )
        self.conn.commit()

    def _run(self, **kwargs):
        kwargs.setdefault("exclude_zone_ids", {REDACTED})
        return closure.run(self.conn, RedactionConfig(**kwargs))

    def _present(self, table, entity_id):
        return (
            self.conn.execute(
                f"SELECT COUNT(*) FROM {table} WHERE id = ?", (entity_id,)
            ).fetchone()[0]
            == 1
        )

    def _spawn_zones(self, monster_id):
        return {
            row[0]
            for row in self.conn.execute(
                "SELECT zone_id FROM monster_spawns WHERE monster_id = ?", (monster_id,)
            )
        }


class AggregateTests(ReachabilityTestCase):
    """A row composed of members goes when every member goes.

    An armour set bonus names the pieces that grant it. The pieces have no
    source of their own, so neither they nor the bonus appear in either
    closure, and the subtraction cannot select the bonus. It is removed for
    the one reason that holds: nothing it is composed of survives.
    """

    def _set_bonus(self, set_id, *piece_ids):
        for piece in piece_ids:
            self._item(piece)
        members = ", ".join(f'"{piece}"' for piece in piece_ids)
        self._item(set_id, augment_armor_set_item_ids=f"[{members}]")

    def test_a_bonus_whose_every_piece_is_removed_goes_with_them(self):
        self._set_bonus("set_bonus", "piece_one", "piece_two")

        removals = self._run(exclude_entity_ids={"piece_one", "piece_two"})

        self.assertFalse(self._present("items", "set_bonus"))
        followed = next(r.via for r in removals if r.entity_id == "set_bonus")
        self.assertEqual(followed, ["items:piece_one", "items:piece_two"])

    def test_a_bonus_keeps_standing_while_one_piece_remains(self):
        self._set_bonus("set_bonus", "piece_one", "piece_two")

        self._run(exclude_entity_ids={"piece_one"})

        self.assertTrue(self._present("items", "set_bonus"))

    def test_an_item_that_names_no_member_is_untouched(self):
        # The closure keeps content that nothing reaches, so a rule phrased over
        # absent parents rather than removed members would take this item.
        self._item("sourceless")

        self._run(exclude_entity_ids=set())

        self.assertTrue(self._present("items", "sourceless"))


class SharedSourceTests(ReachabilityTestCase):
    """An entity with a surviving public source stays published.

    This is what keeps Earth Elemental on the site: it spawns inside the
    excluded zone and in three released zones.
    """

    def test_a_monster_spawning_in_both_zones_survives(self):
        self._monster("shared", PUBLISHED, REDACTED)

        self._run()

        self.assertTrue(self._present("monsters", "shared"))

    def test_it_keeps_only_its_published_spawns(self):
        self._monster("shared", PUBLISHED, REDACTED)

        self._run()

        self.assertEqual(self._spawn_zones("shared"), {PUBLISHED})

    def test_a_monster_spawning_only_in_the_excluded_zone_is_removed(self):
        self._monster("private", REDACTED)

        self._run()

        self.assertFalse(self._present("monsters", "private"))


class DepthTests(ReachabilityTestCase):
    """Removal follows references beyond one step."""

    def test_removal_reaches_an_item_two_steps_away(self):
        # zone -> spawn -> monster -> drop -> item
        self._item("loot")
        self._monster("dropper", REDACTED)
        self._loot("dropper", "loot")
        self.conn.commit()

        removals = self._run()

        self.assertFalse(self._present("items", "loot"))
        depth = next(r.distance for r in removals if r.entity_id == "loot")
        self.assertGreater(depth, 1)

    def test_the_reason_chain_names_what_it_followed(self):
        self._item("loot")
        self._monster("dropper", REDACTED)
        self._loot("dropper", "loot")
        self.conn.commit()

        removals = self._run()

        followed = next(r.via for r in removals if r.entity_id == "loot")
        self.assertIn("loot_pool_entries:dropper_loot_entry", followed)


class UnconnectedContentTests(ReachabilityTestCase):
    """Content reachable from nothing is untouched.

    Removal is the difference between two closures, not a hunt for orphans. The
    published database holds many items with no source, several on purpose.
    """

    def test_an_item_with_no_source_at_all_survives(self):
        self._item("unconnected")

        self._run()

        self.assertTrue(self._present("items", "unconnected"))

    def test_a_skill_with_no_user_at_all_survives(self):
        self._skill("unused")

        self._run()

        self.assertTrue(self._present("skills", "unused"))


class RemovedQuestTests(ReachabilityTestCase):
    """A removed quest leaves a count on each published page that listed it."""

    def setUp(self):
        super().setUp()
        self.conn.execute("INSERT INTO npcs (id, name) VALUES ('warden', 'Warden')")
        self.conn.execute(
            "INSERT INTO factions (id, name) VALUES ('gods', 'Ancient Gods')"
        )
        self._item("armour")
        self._dropped_by("armour", "guard", PUBLISHED)
        self._item("relic")
        self.conn.executemany(
            "INSERT INTO quests (id, name, quest_type) VALUES (?, ?, ?)",
            [("secret", "Secret", "equip_item"), ("public", "Public", "kill")],
        )
        self.conn.executemany(
            "INSERT INTO npc_quest_memberships (id, npc_id, quest_id, role, ordinal) "
            "VALUES (?, 'warden', ?, ?, ?)",
            [
                ("offer_secret", "secret", "offer", 0),
                ("complete_secret", "secret", "complete", 0),
                ("offer_public", "public", "offer", 1),
            ],
        )
        for ordinal, item, role in (
            (0, "armour", "equipped"),
            (1, "relic", "gather_counter"),
        ):
            self.conn.execute(
                "INSERT INTO quest_objectives (id, quest_id, ordinal, kind, role, amount) "
                "VALUES (?, 'secret', ?, 'item', ?, 1)",
                (f"secret_{ordinal}", ordinal, role),
            )
            self.conn.execute(
                "INSERT INTO quest_objective_items (id, item_id) VALUES (?, ?)",
                (f"secret_{ordinal}", item),
            )
        self.conn.execute(
            "INSERT INTO quest_faction_requirements (id, quest_id, ordinal, faction_id, standing) "
            "VALUES ('secret_standing', 'secret', 0, 'gods', 721000)"
        )
        self.conn.commit()
        self._run(exclude_zone_ids=set(), exclude_entity_ids={"secret", "relic"})

    def _counts(self, table):
        return sorted(self.conn.execute(f"SELECT * FROM {table}"))

    def test_the_npc_counts_the_removed_quest_it_offers_and_completes(self):
        self.assertFalse(self._present("quests", "secret"))
        self.assertEqual(
            self._counts("redacted_quest_npcs"),
            [("warden", "complete", 1), ("warden", "offer", 1)],
        )

    def test_an_item_counts_the_removed_quest_unless_it_is_removed_too(self):
        self.assertEqual(self._counts("redacted_quest_items"), [("armour", 1)])

    def test_the_faction_counts_the_removed_quest_that_needs_its_standing(self):
        self.assertEqual(self._counts("redacted_quest_factions"), [("gods", 1)])


class RemovedRecipeTests(ReachabilityTestCase):
    """A recipe removed with its product leaves a count on its materials."""

    def setUp(self):
        super().setUp()
        self._item("ore")
        self._dropped_by("ore", "miner", PUBLISHED)
        self._item("relic", ignore_journal=1)
        self.conn.execute(
            "INSERT INTO crafting_recipes (id, result_item_id) VALUES ('relic', 'relic')"
        )
        self.conn.execute(
            "INSERT INTO acquisition_methods(id,kind,rule_id) VALUES ('make_relic','recipe','crafting')"
        )
        self.conn.execute(
            "INSERT INTO acquisition_recipe_details(id,crafting_recipe_id,declared_result_item_id,result_amount,tier,display_kind) "
            "VALUES ('make_relic','relic','relic',1,0,'crafting')"
        )
        self.conn.execute(
            "INSERT INTO acquisition_cost_groups(id,method_id,phase,quantity_rule,consumption_rule) "
            "VALUES ('make_relic_cost','make_relic','attempt','fixed','on_success')"
        )
        self.conn.execute(
            "INSERT INTO acquisition_inputs(id,cost_group_id,ordinal,resource_kind,item_id,amount,role) "
            "VALUES ('make_relic_input','make_relic_cost',0,'item','ore',2,'material')"
        )
        self.conn.commit()
        self._run(exclude_zone_ids=set())

    def test_the_material_counts_the_removed_recipe(self):
        self.assertFalse(self._present("items", "relic"))
        self.assertFalse(self._present("acquisition_methods", "make_relic"))
        self.assertEqual(
            sorted(self.conn.execute("SELECT * FROM redacted_recipe_items")),
            [("ore", "material", 1)],
        )


class ReferenceKindTests(ReachabilityTestCase):
    """Reachability considers every kind of reference, not monster use alone."""

    def test_a_skill_used_only_as_a_weapon_proc_survives(self):
        # The weapon must be live. An item no zone can reach is untouched, and
        # it confers no reachability on the skill it names.
        self._skill("proc")
        self._item("blade", weapon_proc_effect_id="proc")
        self._dropped_by("blade", "seller", PUBLISHED)
        self._monster("carrier", REDACTED)
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("carrier:1", "proc"),
        )
        self.conn.commit()

        self._run()

        self.assertFalse(self._present("monsters", "carrier"))
        self.assertTrue(self._present("skills", "proc"))
        self.assertTrue(self._present("items", "blade"))

    def test_a_skill_reaching_nothing_else_goes_with_its_monster(self):
        self._skill("private_proc")
        self._monster("carrier", REDACTED)
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("carrier:1", "private_proc"),
        )
        self.conn.commit()
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.assertFalse(self.conn.in_transaction)

        self._run()
        self.assertTrue(self.conn.in_transaction)
        self.conn.commit()
        self.assertEqual(self.conn.execute("PRAGMA foreign_key_check").fetchall(), [])
        self.assertEqual(self.conn.execute("PRAGMA foreign_keys").fetchone(), (1,))

        self.assertFalse(self._present("skills", "private_proc"))

    def test_a_summoned_monster_goes_with_its_only_skill(self):
        self._skill("private_summon")
        self._monster("carrier", REDACTED)
        self._monster("summoned")
        self.conn.execute(
            "UPDATE skills SET summoned_monster_id = ?, summoned_variant_id = ? "
            "WHERE id = ?",
            ("summoned", "summoned:1", "private_summon"),
        )
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("carrier:1", "private_summon"),
        )
        self.conn.commit()

        self._run()

        self.assertFalse(self._present("skills", "private_summon"))
        self.assertFalse(self._present("monsters", "summoned"))
        self.assertFalse(self._present("monster_variants", "summoned:1"))

    def test_summoned_pets_go_with_their_only_skill(self):
        self._skill("private_summon")
        self._monster("carrier", REDACTED)
        for pet_id in ("player", "archer", "reaper"):
            self.conn.execute(
                "INSERT INTO pets "
                "(id, name, type_monster, level, level_max, health_multiplier, icon_path) "
                "VALUES (?, ?, 'Creature', 1, 50, 1.0, 'companion_icon')",
                (pet_id, pet_id),
            )
        self.conn.execute(
            "UPDATE skills SET pet_id = 'player', archer_pet_id = 'archer', "
            "reaper_pet_id = 'reaper' "
            "WHERE id = 'private_summon'"
        )
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("carrier:1", "private_summon"),
        )
        self.conn.commit()

        self._run()

        self.assertFalse(self._present("skills", "private_summon"))
        self.assertFalse(self._present("pets", "player"))
        self.assertFalse(self._present("pets", "archer"))
        self.assertFalse(self._present("pets", "reaper"))

    def test_an_unreachable_weapon_does_not_keep_its_proc_alive(self):
        """The boundary the requirement turns on: the weapon must be live.

        An item no zone can reach is left published, because removal is a
        subtraction rather than a hunt for orphans. It is not a source, so it
        cannot save a skill whose only other user is removed.
        """
        self._skill("proc")
        self._item("unreachable_blade", weapon_proc_effect_id="proc")
        self._monster("carrier", REDACTED)
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("carrier:1", "proc"),
        )
        self.conn.commit()

        self._run()

        self.assertTrue(self._present("items", "unreachable_blade"))
        self.assertFalse(self._present("skills", "proc"))

    def test_a_relic_buff_keeps_its_skill(self):
        self._skill("blessing")
        self._item("relic", relic_buff_id="blessing")
        self._dropped_by("relic", "keeper", PUBLISHED)
        self._monster("carrier", REDACTED)
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("carrier:1", "blessing"),
        )
        self.conn.commit()

        self._run()

        self.assertTrue(self._present("skills", "blessing"))

    def test_a_class_skill_survives_when_only_a_removed_monster_also_casts_it(self):
        # A player of the class learns the skill wherever the class is played,
        # so the class list keeps it although its only monster caster is gone.
        self.conn.execute(
            "INSERT INTO classes (id, name, description, primary_role, difficulty, "
            "resource_type, compatible_races) VALUES "
            "('druid', 'Druid', '', 'healer', 1, 'mana', '[]')"
        )
        self._skill("fireball")
        self.conn.execute(
            "UPDATE skills SET player_classes = '[\"druid\"]' WHERE id = 'fireball'"
        )
        self._monster("adventurer", REDACTED)
        self.conn.execute(
            "INSERT INTO monster_variant_skills "
            "(variant_id, skill_id, skill_index, runtime_level) VALUES (?, ?, 0, 1)",
            ("adventurer:1", "fireball"),
        )
        self.conn.commit()

        self._run()

        self.assertFalse(self._present("monsters", "adventurer"))
        self.assertTrue(self._present("skills", "fireball"))

    def test_the_trial_keeps_a_monster_that_otherwise_stands_in_a_removed_zone(self):
        self._monster("spirit", REDACTED)
        self.conn.execute(
            "INSERT INTO ancients_trial (id, zone_id, start_delay_seconds, health_multiplier) "
            "VALUES ('trial_of_the_ancients', ?, 30, 0.9)",
            (PUBLISHED,),
        )
        self.conn.execute(
            "INSERT INTO ancients_trial_monsters "
            "(trial_id, wave_number, ordinal, monster_id, variant_id, level) "
            "VALUES ('trial_of_the_ancients', 0, 0, 'spirit', 'spirit:1', 35)"
        )
        self.conn.commit()

        self._run()

        self.assertTrue(self._present("monsters", "spirit"))
        self.assertEqual(self._spawn_zones("spirit"), set())
        self.assertEqual(
            self.conn.execute(
                "SELECT monster_id, variant_id FROM ancients_trial_monsters"
            ).fetchall(),
            [("spirit", "spirit:1")],
        )

    def test_a_removed_zone_takes_the_companion_effect_of_its_dangerous_ground(self):
        self._skill("searing_pain")
        self._skill("searing_pain_m")
        self.conn.execute(
            "INSERT INTO traps (id, name, type, zone_id, effect_skill_id, companion_effect_skill_id) "
            "VALUES ('lava', 'Lava', 'dangerous_ground', ?, 'searing_pain', 'searing_pain_m')",
            (REDACTED,),
        )
        self.conn.commit()

        self._run()

        self.assertFalse(self._present("skills", "searing_pain"))
        self.assertFalse(self._present("skills", "searing_pain_m"))


class ProseTests(ReachabilityTestCase):
    """Prose that names an excluded zone is not a reference."""

    def test_a_name_holding_the_zone_name_does_not_cause_removal(self):
        self._item("key_to_old_valorath")
        self.conn.execute(
            "UPDATE items SET name = 'Key to Old Valorath' "
            "WHERE id = 'key_to_old_valorath'"
        )
        self.conn.commit()

        self._run()

        self.assertTrue(self._present("items", "key_to_old_valorath"))

    def test_a_description_naming_the_zone_does_not_cause_removal(self):
        self._item("tome", tooltip_html="Tales of Old Valorath and its fall")

        self._run()

        self.assertTrue(self._present("items", "tome"))


if __name__ == "__main__":
    unittest.main()
