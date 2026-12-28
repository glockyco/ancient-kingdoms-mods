"""Redaction configuration loading and application."""

import sqlite3
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

from rich.console import Console

from compendium.redactions.challenge import parse_policy
from compendium.utils.paths import get_repo_root

console = Console()

# The tables whose rows `entities.exclude` can name.
EXCLUDABLE_TABLES = ("items", "skills", "monsters", "quests", "npcs")


class UnmatchedRedaction(Exception):
    """A rule names something the export does not contain."""


@dataclass
class RedactionConfig:
    """Redaction rules loaded from redactions.toml.

    Two zone mechanisms act independently, and a zone is subject only to the
    mechanisms that name it:

    - ``suppress_position_zone_ids`` keeps every entity of the zone and removes
      its geometry, for a released zone whose positions the compendium leaves
      out at the developers' request.
    - ``exclude_zone_ids`` removes the zone and everything related to it, for a
      zone that has not shipped.

    ``exclude_entity_ids`` names content that must not be published but that no
    rule over the data can select, because it holds no distinguishing reference.

    ``challenge_policy`` lists, per Chambers challenge family, the fields that may be
    published. It is closed by default: an absent or empty entry publishes no row,
    and a policy that is missing or malformed fails the load.
    """

    hide_crafting_item_ids: set[str] = field(default_factory=set)
    suppress_position_zone_ids: set[str] = field(default_factory=set)
    exclude_zone_ids: set[str] = field(default_factory=set)
    exclude_entity_ids: set[str] = field(default_factory=set)
    challenge_policy: dict[str, frozenset[str]] = field(default_factory=dict)
    # Quests and skills only an unoffered class has, keyed by table. The build
    # fills it from the data, because no character can have them until the
    # character creator offers the class.
    unoffered_class_ids: dict[str, set[str]] = field(default_factory=dict)


def require_matches(conn: sqlite3.Connection, redactions: RedactionConfig) -> None:
    """Raise when a rule names an ID that the loaded export does not have.

    After a rename in the game, the old ID would remove nothing and the content
    would be published under its new one.
    """
    rules = (
        ("items.hide_crafting", redactions.hide_crafting_item_ids, ("items",)),
        (
            "zones.suppress_positions",
            redactions.suppress_position_zone_ids,
            ("zones",),
        ),
        ("zones.exclude_unreleased", redactions.exclude_zone_ids, ("zones",)),
        ("entities.exclude", redactions.exclude_entity_ids, EXCLUDABLE_TABLES),
    )
    unmatched = [
        f"{rule}: {entity_id}"
        for rule, ids, tables in rules
        for entity_id in sorted(ids)
        if not any(
            conn.execute(f"SELECT 1 FROM {table} WHERE id = ?", (entity_id,)).fetchone()
            for table in tables
        )
    ]
    if unmatched:
        raise UnmatchedRedaction(
            "redactions.toml names IDs that the export does not contain: "
            + ", ".join(unmatched)
            + ". Find out whether the game renamed or removed them, then update the rule."
        )


def load_redactions(config_path: Path | None = None) -> RedactionConfig:
    """Load redaction rules from redactions.toml.

    Raises `FileNotFoundError` when the file is absent. An empty configuration
    would publish every unreleased zone, every named entity, and every withheld
    position, and the build would report success. The file is required.
    """
    if config_path is None:
        # Ask for the repository root rather than counting directories upwards.
        # A count is silently wrong the moment this module moves, and the file
        # it fails to find is the one that configures every redaction.
        config_path = get_repo_root() / "redactions.toml"

    if not config_path.exists():
        raise FileNotFoundError(
            f"Required redaction configuration is unavailable: {config_path}. "
            "Building without it would publish content that redaction removes."
        )

    with open(config_path, "rb") as f:
        data = tomllib.load(f)

    zones = data.get("zones", {})
    config = RedactionConfig(
        hide_crafting_item_ids=set(
            data.get("items", {}).get("hide_crafting", {}).get("ids", [])
        ),
        suppress_position_zone_ids=set(
            zones.get("suppress_positions", {}).get("zone_ids", [])
        ),
        exclude_zone_ids=set(zones.get("exclude_unreleased", {}).get("zone_ids", [])),
        exclude_entity_ids=set(
            data.get("entities", {}).get("exclude", {}).get("ids", [])
        ),
        challenge_policy=parse_policy(data),
    )

    if config.hide_crafting_item_ids:
        console.print(
            f"  Hiding crafting for {len(config.hide_crafting_item_ids)} items"
        )
    if config.suppress_position_zone_ids:
        console.print(
            "  Suppressing positions in "
            f"{len(config.suppress_position_zone_ids)} zones: "
            + ", ".join(sorted(config.suppress_position_zone_ids))
        )
    if config.exclude_zone_ids:
        console.print(
            f"  Excluding {len(config.exclude_zone_ids)} unreleased zones: "
            + ", ".join(sorted(config.exclude_zone_ids))
        )
    if config.exclude_entity_ids:
        console.print(
            f"  Excluding {len(config.exclude_entity_ids)} named entities: "
            + ", ".join(sorted(config.exclude_entity_ids))
        )

    return config
