"""The reader that recovers the class and race pairing from the character creator."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from compendium import class_races
from compendium.class_races import (
    PairingUnreadableError,
    compare,
    race_identifier,
    read_pairing,
)
from compendium.commands import class_races as class_races_command


@pytest.fixture(autouse=True)
def hidden_paladin(monkeypatch: pytest.MonkeyPatch):
    """The synthetic creator below hides its Paladin."""
    monkeypatch.setattr(class_races, "UNOFFERED_CLASS_IDS", frozenset({"paladin"}))


CLASS_NAMES = ("Warrior", "Ranger", "Cleric", "Druid", "Paladin")
RACE_NAMES = ("Human", "Dwarf", "Dark Elf")

# Case bodies in the shapes the decompiler emits for `CanChooseClass`.
ALLOW_ALL = ("\t\t\treturn true;",)
REFUSE_ALL = ("\t\t\treturn false;",)
NOT_DWARF = ('\t\t\treturn race != "Dwarf";',)
SWITCH_EXCEPT_DWARF_AND_DARK_ELF = (
    "\t\t{",
    "\t\t\tbool result;",
    "\t\t\tswitch (race)",
    "\t\t\t{",
    '\t\t\tcase "Dwarf":',
    '\t\t\tcase "Dark Elf":',
    "\t\t\t\tresult = true;",
    "\t\t\t\tbreak;",
    "\t\t\tdefault:",
    "\t\t\t\tresult = false;",
    "\t\t\t\tbreak;",
    "\t\t\t}",
    "\t\t\treturn !result;",
    "\t\t}",
)
CONDITIONAL_ONLY_HUMAN_AND_DWARF = (
    "\t\t{",
    '\t\t\tbool result = ((race == "Human" || race == "Dwarf") ? true : false);',
    "\t\t\treturn result;",
    "\t\t}",
)


def creator(
    cases: dict[int, tuple[str, ...]],
    *,
    classes: tuple[str, ...] = CLASS_NAMES,
    races: tuple[str, ...] = RACE_NAMES,
    default: tuple[str, ...] = REFUSE_ALL,
) -> str:
    """Synthetic creator source with the button tables and a `CanChooseClass`."""
    lines = [
        "public class UICharacterEditor : MonoBehaviour",
        "{",
        "\tprivate void CacheCharacterCreationControls()",
        "\t{",
        f"\t\traceOptions = new(string, Button, Image)[{len(races)}]",
        "\t\t{",
        *(f'\t\t\t("{race}", button, frame),' for race in races),
        "\t\t};",
        f"\t\tclassOptions = new(Button, Image)[{len(classes)}]",
        "\t\t{",
        *(f"\t\t\t({name}Button, image{name})," for name in classes),
        "\t\t};",
        "\t}",
        "",
        "\tprivate static bool CanChooseClass(string race, int classIndex)",
        "\t{",
        "\t\tswitch (classIndex)",
        "\t\t{",
    ]
    for index, body in cases.items():
        lines.append(f"\t\tcase {index}:")
        lines.extend(body)
    lines.append("\t\tdefault:")
    lines.extend(default)
    lines.extend(
        [
            "\t\t}",
            "\t}",
            "",
            "\tprivate void SelectRace(string race)",
            "\t{",
            "\t}",
            "}",
        ]
    )
    return "\n".join(lines)


# Warrior, Ranger: everyone. Cleric: not Dwarf. Druid: neither Dwarf nor Dark Elf.
# Paladin: nobody, like a class the creator still hides.
GAME = creator(
    {
        0: (),
        1: ALLOW_ALL,
        2: NOT_DWARF,
        3: SWITCH_EXCEPT_DWARF_AND_DARK_ELF,
        4: REFUSE_ALL,
    }
)


def test_each_case_shape_yields_its_races():
    pairing = read_pairing(GAME)
    assert pairing.races_by_class == {
        "Warrior": ["dark_elf", "dwarf", "human"],
        "Ranger": ["dark_elf", "dwarf", "human"],
        "Cleric": ["dark_elf", "human"],
        "Druid": ["human"],
        "Paladin": [],
    }


def test_a_conditional_result_names_the_races_it_compares():
    pairing = read_pairing(creator({3: CONDITIONAL_ONLY_HUMAN_AND_DWARF}))
    assert pairing.races_by_class["Druid"] == ["dwarf", "human"]
    # Indexes without a case fall through to the refusing default.
    assert pairing.races_by_class["Warrior"] == []


def test_a_case_that_asks_a_helper_reads_its_race_list():
    utils = (
        "\tprivate static readonly List<string> paladinRaces = "
        'new List<string> { "Human", "Dark Elf" };\n\n'
        "\tpublic static bool RaceAllowsPaladin(string raceName)\n\t{\n"
        "\t\treturn paladinRaces.Contains(raceName);\n\t}\n"
    )
    source = creator({4: ("\t\t\treturn Utils.RaceAllowsPaladin(race);",)})
    assert read_pairing(source, utils).races_by_class["Paladin"] == [
        "dark_elf",
        "human",
    ]
    with pytest.raises(PairingUnreadableError, match="RaceAllowsPaladin"):
        read_pairing(source)


def test_the_reader_inverts_the_table_across_races():
    pairing = read_pairing(GAME)
    assert pairing.classes_by_race["dwarf"] == ["Warrior", "Ranger"]
    assert pairing.classes_by_race["human"] == ["Warrior", "Ranger", "Cleric", "Druid"]


def test_a_case_with_an_unknown_statement_is_refused():
    """Guessing what an unfamiliar branch does would publish a rule the game lacks."""
    source = creator({0: ("\t\t\treturn IsUnlocked(race);",)})
    with pytest.raises(PairingUnreadableError, match="does not know"):
        read_pairing(source)


def test_a_race_switch_whose_default_allows_is_refused():
    """The reader cannot name the races that an allowing default covers."""
    body = tuple(
        line.replace("result = false;", "result = true;")
        for line in SWITCH_EXCEPT_DWARF_AND_DARK_ELF
    )
    with pytest.raises(PairingUnreadableError, match="every race it does not name"):
        read_pairing(creator({0: body}))


def test_an_allowing_default_is_refused():
    with pytest.raises(PairingUnreadableError, match="every class it does not name"):
        read_pairing(creator({}, default=ALLOW_ALL))


def test_a_case_without_a_button_is_refused():
    with pytest.raises(PairingUnreadableError, match="without a button"):
        read_pairing(creator({9: ALLOW_ALL}))


def test_source_without_the_button_tables_is_refused():
    with pytest.raises(PairingUnreadableError, match="classOptions"):
        read_pairing(GAME.replace("classOptions", "otherOptions"))


def test_a_compound_race_name_becomes_an_identifier():
    assert race_identifier("Dark Elf") == "dark_elf"
    assert race_identifier("Fire Goblin") == "fire_goblin"
    assert race_identifier("Human") == "human"


PUBLISHED = {
    "Warrior": ["dark_elf", "dwarf", "human"],
    "Ranger": ["dark_elf", "dwarf", "human"],
    "Cleric": ["dark_elf", "human"],
    "Druid": ["human"],
}


def test_a_matching_published_table_reports_nothing():
    """A class no race may choose needs no published entry."""
    assert compare(PUBLISHED, read_pairing(GAME)) == []


def test_a_class_the_creator_offers_is_checked_rather_than_skipped():
    """A patch that opens a class must fail the check until the table lists it."""
    source = GAME.replace(
        "\t\tcase 4:\n\t\t\treturn false;", "\t\tcase 4:\n\t\t\treturn true;"
    )
    assert compare(PUBLISHED, read_pairing(source)) == [
        "Paladin: absent from the published table",
        "UNOFFERED_CLASS_IDS lists paladin, the creator hides nothing",
    ]


def test_a_published_class_the_creator_hides_is_named():
    published = {**PUBLISHED, "Paladin": ["human"]}
    assert compare(published, read_pairing(GAME)) == [
        "Paladin: the character creator offers it to no race"
    ]


def test_a_missing_race_is_named():
    published = {**PUBLISHED, "Warrior": ["human"]}
    assert compare(published, read_pairing(GAME)) == [
        "Warrior: missing dark_elf, dwarf"
    ]


def test_a_race_the_game_refuses_is_named():
    published = {**PUBLISHED, "Druid": ["dwarf", "human"]}
    assert compare(published, read_pairing(GAME)) == [
        "Druid: lists dwarf which the game refuses"
    ]


def test_an_unknown_class_in_the_published_table_is_named():
    published = {**PUBLISHED, "Monk": ["human"]}
    assert "Monk: not a class the game defines" in compare(
        published, read_pairing(GAME)
    )


@pytest.mark.parametrize("valid", [True, False])
def test_explicit_check_uses_curated_classes_and_snapshot(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, valid: bool
):
    curated_dir = tmp_path / "build-pipeline" / "curated"
    curated_dir.mkdir(parents=True)
    entries = [
        {"name": name, "compatible_races": races} for name, races in PUBLISHED.items()
    ]
    if not valid:
        entries[0]["compatible_races"] = ["dwarf"]
    (curated_dir / "classes.json").write_text(json.dumps(entries))
    snapshot = tmp_path / "server-scripts"
    snapshot.mkdir()
    (snapshot / "UICharacterEditor.cs").write_text(GAME)
    monkeypatch.setattr(class_races_command, "get_repo_root", lambda: tmp_path)
    assert class_races_command.run({}) == (0 if valid else 1)
