"""Which races each class accepts, read from the game's character creator.

The engine does not pair a class with a race anywhere a tool can query. Character
creation takes both as independent strings and cross-checks neither, and no runtime
structure lists the races a class allows. The rule exists only in the character
creator, which enables or disables one class button per race.

- Source: server-scripts/UICharacterEditor.cs:CacheCharacterCreationControls — the race and class button order
- Source: server-scripts/UICharacterEditor.cs:CanChooseClass — a switch on the class button index
- Source: server-scripts/Utils.cs:RaceAllowsPaladin — the race list that the Paladin case of CanChooseClass asks
- Source: server-scripts/UICharacterEditor.cs:SelectRace — applies CanChooseClass to every class button

The class and race lists come from the creator's button tables rather than from
this module, so a class that a patch adds is checked instead of skipped. A class
that no race may choose, such as one the creator still hides, is not offered at
character creation and needs no published entry.

`compatible_races` is curated pipeline input. The explicit check compares it with
the character creator whenever the game updates.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

_CLASS_OPTIONS = re.compile(
    r"classOptions = new\([^)]*\)\[\d+\]\s*\{(.*?)\};", re.DOTALL
)
_CLASS_OPTION = re.compile(r"\((\w+)Button,")
_RACE_OPTIONS = re.compile(r"raceOptions = new\([^)]*\)\[\d+\]\s*\{(.*?)\};", re.DOTALL)
_RACE_OPTION = re.compile(r'\("([^"]+)",')
_RULE_SIGNATURE = "bool CanChooseClass(string race, int classIndex)"
_MEMBER = re.compile(r"^\t(?:public|private|protected|internal)\s")

# The statements a decompiled `CanChooseClass` case consists of. The reader refuses
# any other statement rather than guessing what it does.
_INDEX_LABEL = re.compile(r"^case (\d+):$")
_RACE_LABEL = re.compile(r'^case "([^"]+)":$')
_RACE_COMPARE = re.compile(r'^return race (==|!=) "([^"]+)";$')
# A case that asks a helper in `Utils`, which looks the race up in a list.
_RACE_HELPER = re.compile(r"^return Utils\.(\w+)\(race\);$")
_RACE_EQUALS = re.compile(r'race == "([^"]+)"')
_RESULT_FROM_RACES = re.compile(
    r'^bool result = \(\((race == "[^"]+"(?: \|\| race == "[^"]+")*)\) \? true : false\);$'
)
_IGNORED = frozenset(
    {"{", "}", "break;", "switch (classIndex)", "switch (race)", "bool result;"}
)

Rule = Callable[[str], bool]

# Classes the game defines but the character creator offers to no race. The site
# hides these classes and their skills and publishes their items with a note
# that the class is not playable yet. `classes check-races` verifies the list.
UNOFFERED_CLASS_IDS: frozenset[str] = frozenset()


class PairingUnreadableError(RuntimeError):
    """The creator source did not have the shape this reader needs."""


@dataclass(frozen=True)
class Pairing:
    """Races each class accepts, keyed by class name, as race identifiers."""

    classes: tuple[str, ...]
    races_by_class: dict[str, list[str]]
    classes_by_race: dict[str, list[str]]


def race_identifier(name: str) -> str:
    """Turn a creator race name such as `Dark Elf` into `dark_elf`."""
    return name.lower().replace(" ", "_")


def _member_body(lines: list[str], start: int) -> list[str]:
    """The lines of the member declared at `start`, up to the next member."""
    end = next(
        (
            index
            for index in range(start + 1, len(lines))
            if _MEMBER.match(lines[index])
        ),
        len(lines),
    )
    return lines[start:end]


def _helper_races(name: str, utils: str) -> set[str]:
    """The races that the `Utils` helper `name` accepts, from its race list."""
    body = re.search(
        rf"static bool {name}\(string \w+\)\s*\{{\s*return (\w+)\.Contains\(\w+\);\s*\}}",
        utils,
    )
    races = body and re.search(
        rf"\b{body.group(1)} = new List<string>(?:\(\d*\))? \{{([^}}]*)\}};", utils
    )
    if not races:
        raise PairingUnreadableError(f"Utils.{name} does not look a race up in a list.")
    return set(re.findall(r'"([^"]+)"', races.group(1)))


def _case_rule(index: str, statements: list[str], utils: str) -> Rule:
    """The race predicate one `CanChooseClass` case returns."""
    if len(statements) == 1 and (match := _RACE_HELPER.match(statements[0])):
        accepted = _helper_races(match.group(1), utils)
        return lambda race: race in accepted
    if statements == ["return true;"]:
        return lambda _race: True
    if statements == ["return false;"]:
        return lambda _race: False
    if len(statements) == 1 and (match := _RACE_COMPARE.match(statements[0])):
        operator, name = match.groups()
        return (
            (lambda race: race == name)
            if operator == "=="
            else (lambda race: race != name)
        )

    *setup, final = statements or ["<empty>"]
    if final not in ("return result;", "return !result;"):
        raise PairingUnreadableError(
            f"CanChooseClass case {index} ends with a statement this reader does not "
            f"know: {final!r}"
        )
    matching: set[str] = set()
    if len(setup) == 1 and (match := _RESULT_FROM_RACES.match(setup[0])):
        matching.update(_RACE_EQUALS.findall(match.group(1)))
    else:
        pending: list[str] = []
        for statement in setup:
            if match := _RACE_LABEL.match(statement):
                pending.append(match.group(1))
            elif statement == "result = true;":
                matching.update(pending)
                pending = []
            elif statement == "result = false;":
                pending = []
            elif statement == "default:":
                # A default that sets true would cover races no label names.
                pending = ["<default>"]
            else:
                raise PairingUnreadableError(
                    f"CanChooseClass case {index} has a statement this reader does "
                    f"not know: {statement!r}"
                )
        if "<default>" in matching:
            raise PairingUnreadableError(
                f"CanChooseClass case {index} allows every race it does not name."
            )
    inverted = final == "return !result;"
    return lambda race: (race in matching) != inverted


def _class_rules(lines: list[str], utils: str) -> tuple[dict[int, Rule], Rule]:
    """The rule of each class index in `CanChooseClass`, and its default."""
    start = next(
        (index for index, line in enumerate(lines) if _RULE_SIGNATURE in line), None
    )
    if start is None:
        raise PairingUnreadableError("CanChooseClass was not found.")

    rules: dict[int, Rule] = {}
    labels: list[str] = []
    statements: list[str] = []
    default: Rule | None = None

    def close() -> None:
        nonlocal default
        if not labels:
            return
        rule = _case_rule("/".join(labels), statements, utils)
        for label in labels:
            if label == "default":
                default = rule
            else:
                rules[int(label)] = rule

    for raw in _member_body(lines, start)[2:]:
        statement = raw.strip()
        if not statement or statement in _IGNORED:
            continue
        # Class labels sit at the class switch's depth; nested race switches sit deeper.
        if raw.startswith("\t\t") and not raw.startswith("\t\t\t"):
            match = _INDEX_LABEL.match(statement)
            if match or statement == "default:":
                if statements:
                    close()
                    labels, statements = [], []
                labels.append(match.group(1) if match else "default")
                continue
        statements.append(statement)
    close()

    if default is None:
        raise PairingUnreadableError("CanChooseClass has no default case.")
    if default("<any race>"):
        raise PairingUnreadableError(
            "CanChooseClass allows every class it does not name."
        )
    return rules, default


def read_pairing(source: str, utils: str = "") -> Pairing:
    """Read the class and race pairing from `UICharacterEditor` source text.

    `utils` is the source of `Utils`, which holds the race lists some cases ask.

    `SelectRace` enables each class button whose index `CanChooseClass` accepts for
    the selected race. The button tables give the class and race names.
    """
    lines = source.split("\n")
    class_table = _CLASS_OPTIONS.search(source)
    if class_table is None:
        raise PairingUnreadableError("The classOptions table was not found.")
    classes = tuple(_CLASS_OPTION.findall(class_table.group(1)))
    race_table = _RACE_OPTIONS.search(source)
    if race_table is None:
        raise PairingUnreadableError("The raceOptions table was not found.")
    races = _RACE_OPTION.findall(race_table.group(1))
    if not classes or not races:
        raise PairingUnreadableError("The class or race table is empty.")

    rules, default = _class_rules(lines, utils)
    unknown = sorted(index for index in rules if index >= len(classes))
    if unknown:
        raise PairingUnreadableError(
            f"CanChooseClass names class indexes without a button: {unknown}."
        )

    classes_by_race = {
        race_identifier(race): [
            name
            for index, name in enumerate(classes)
            if rules.get(index, default)(race)
        ]
        for race in races
    }
    races_by_class = {
        name: sorted(
            race for race, allowed in classes_by_race.items() if name in allowed
        )
        for name in classes
    }
    return Pairing(
        classes=classes,
        races_by_class=races_by_class,
        classes_by_race=classes_by_race,
    )


def read_pairing_from(snapshot_root: Path) -> Pairing:
    """Read the pairing from a decompiled snapshot directory."""
    path = snapshot_root / "UICharacterEditor.cs"
    if not path.is_file():
        raise PairingUnreadableError(f"{path} does not exist.")
    utils = snapshot_root / "Utils.cs"
    return read_pairing(
        path.read_text(encoding="utf-8"),
        utils.read_text(encoding="utf-8") if utils.is_file() else "",
    )


def compare(published: dict[str, list[str]], pairing: Pairing) -> list[str]:
    """Differences between published races per class and the game's own rule.

    Returns one message for each class that disagrees. An empty list means the
    published table matches the game. A class no race may choose needs no entry.
    """
    problems: list[str] = []
    for name in pairing.classes:
        expected = set(pairing.races_by_class[name])
        if name not in published:
            if expected:
                problems.append(f"{name}: absent from the published table")
            continue
        actual = set(published[name])
        if expected == actual:
            continue
        if not expected:
            problems.append(f"{name}: the character creator offers it to no race")
            continue
        missing = sorted(expected - actual)
        extra = sorted(actual - expected)
        detail = []
        if missing:
            detail.append(f"missing {', '.join(missing)}")
        if extra:
            detail.append(f"lists {', '.join(extra)} which the game refuses")
        problems.append(f"{name}: {' and '.join(detail)}")

    for name in sorted(set(published) - set(pairing.classes)):
        problems.append(f"{name}: not a class the game defines")
    unoffered = {
        name.lower() for name in pairing.classes if not pairing.races_by_class[name]
    }
    if unoffered != UNOFFERED_CLASS_IDS:
        problems.append(
            "UNOFFERED_CLASS_IDS lists "
            f"{', '.join(sorted(UNOFFERED_CLASS_IDS)) or 'nothing'}, the creator hides "
            f"{', '.join(sorted(unoffered)) or 'nothing'}"
        )
    return problems
