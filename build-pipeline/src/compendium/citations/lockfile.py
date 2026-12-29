"""Tracked JSON lockfile for citation provenance hashes."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

LOCKFILE_NAME = "citations.lock.json"
# Version 2 maps each target to its hash alone.
LOCKFILE_VERSION = 2


class Lockfile:
    """In-memory representation of the repository lockfile."""

    def __init__(
        self,
        game_version: str | None = None,
        ilspycmd_version: str | None = None,
        steam_build_id: str | None = None,
        targets: dict[str, str] | None = None,
    ) -> None:
        self.game_version = game_version
        self.ilspycmd_version = ilspycmd_version
        self.steam_build_id = steam_build_id
        # The hash of each cited member, by "File.cs:Member".
        self.targets = targets or {}

    @classmethod
    def load(cls, path: Path) -> Lockfile:
        with path.open(encoding="utf-8") as handle:
            value = json.load(handle)
        snapshot = value.get("snapshot", {})
        return cls(
            game_version=snapshot.get("game_version"),
            ilspycmd_version=snapshot.get("ilspycmd_version"),
            steam_build_id=snapshot.get("steam_build_id"),
            targets=value.get("targets", {}),
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "version": LOCKFILE_VERSION,
            "snapshot": {
                "game_version": self.game_version,
                "ilspycmd_version": self.ilspycmd_version,
                "steam_build_id": self.steam_build_id,
            },
            "targets": self.targets,
        }

    def dumps(self) -> str:
        return json.dumps(self.to_dict(), indent=2, sort_keys=True) + "\n"

    def save(self, path: Path) -> None:
        path.write_text(self.dumps(), encoding="utf-8")
