"""Remember which world the map screenshots show.

The screenshots sit outside the export sessions, because a capture takes long and few patches change
the world. This module records the world files of the export that belongs to a capture, so that a patch
that changes one of them asks for a new capture instead of leaving an old map online.
"""

import json
from datetime import datetime
from pathlib import Path

from compendium.session import MANIFEST_NAME

RECORD = "world.json"
_FILES = ("zone_info.json", "zone_triggers.json")
_PICTURES = "images/world/"


class StaleMap(Exception):
    """The screenshots do not show the world of the active export."""


def _world(manifest: dict) -> dict[str, str]:
    """The digest of each file that a changed world changes."""
    return {
        entry["path"]: entry["sha256"]
        for entry in manifest["files"]
        if entry["path"] in _FILES or entry["path"].startswith(_PICTURES)
    }


def _read(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def record_world(session_dir: Path, screenshots_dir: Path, *, accept: bool) -> None:
    """Tie the screenshots to the world of the active export.

    A capture runs after the export of the same start of the game, so screenshots newer than the
    export show its world. Older ones need `accept`, after someone compared the map with the game.
    """
    manifest = _read(session_dir / MANIFEST_NAME)
    captured = _read(screenshots_dir / "metadata.json")["timestamp"]
    if not accept and datetime.fromisoformat(captured) < datetime.fromisoformat(
        manifest["started_at"]
    ):
        require_current_map(session_dir, screenshots_dir)
        return
    record = {"captured": captured, "world": _world(manifest)}
    (screenshots_dir / RECORD).write_text(
        json.dumps(record, indent=2) + "\n", encoding="utf-8"
    )


def require_current_map(session_dir: Path, screenshots_dir: Path) -> None:
    """Raise `StaleMap` when a world file changed since the screenshots."""
    hint = (
        "Capture the world again with `build-tool export --screenshots`. If the map still matches "
        "the game, run `compendium tiles --accept-world` instead."
    )
    path = screenshots_dir / RECORD
    if not path.is_file():
        raise StaleMap(f"Nobody recorded which world the screenshots show. {hint}")
    record = _read(path)
    if record["captured"] != _read(screenshots_dir / "metadata.json")["timestamp"]:
        raise StaleMap(
            "The screenshots are newer than the map. Run `compendium tiles`."
        )
    old, new = record["world"], _world(_read(session_dir / MANIFEST_NAME))
    changed = sorted(
        name for name in old.keys() | new.keys() if old.get(name) != new.get(name)
    )
    if changed:
        raise StaleMap(
            f"The world changed since the map screenshots: {', '.join(changed)}. {hint}"
        )
