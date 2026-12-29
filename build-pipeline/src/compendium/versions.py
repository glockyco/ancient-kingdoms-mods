"""Check that everything the site rests on describes the same game version."""

import json
import re
from collections.abc import Mapping
from pathlib import Path

from compendium.citations.lockfile import LOCKFILE_NAME
from compendium.citations.snapshot import Snapshot
from compendium.session import MANIFEST_NAME


class VersionMismatch(Exception):
    """Two inputs of the site come from different game versions."""


def _published(repo_root: Path) -> str:
    source = repo_root / "website" / "src" / "lib" / "constants" / "version.ts"
    match = re.search(
        r'COMPENDIUM_VERSION = "([\d.]+)"', source.read_text(encoding="utf-8")
    )
    if match is None:
        raise VersionMismatch(f"{source} names no COMPENDIUM_VERSION")
    return match[1]


def _require_equal(what: str, found: Mapping[str, str | None]) -> None:
    if len(set(found.values())) > 1:
        listed = ", ".join(f"{name} has {value}" for name, value in found.items())
        raise VersionMismatch(f"The {what} differ: {listed}.")


def require_one_version(repo_root: Path, session_dir: Path) -> str:
    """The game version that the export, the evidence, the mods and the site share."""
    manifest = json.loads((session_dir / MANIFEST_NAME).read_text(encoding="utf-8"))
    scripts = Snapshot(repo_root / "server-scripts").identity
    lock = json.loads((repo_root / LOCKFILE_NAME).read_text(encoding="utf-8"))
    citations = lock["snapshot"]
    references = json.loads(
        (repo_root / "lib" / "game" / "game.json").read_text(encoding="utf-8")
    )
    _require_equal(
        "game versions",
        {
            "the export": manifest["game_version"],
            "server-scripts": scripts.game_version,
            LOCKFILE_NAME: citations["game_version"],
            "lib/game": references["gameVersion"],
            "version.ts": _published(repo_root),
        },
    )
    # One version can come in several builds, and the evidence has to be the exported one.
    _require_equal(
        "Steam builds",
        {
            "the export": manifest["steam_build_id"],
            "server-scripts": scripts.steam_build_id,
            LOCKFILE_NAME: citations["steam_build_id"],
        },
    )
    return manifest["game_version"]
