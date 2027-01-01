"""Save command - keeps the data of each game version outside the repository.

An export keeps only the new session and the one before it, and the data of an old game version can't
be exported again.
"""

import json
import shutil
import subprocess
import tempfile
from pathlib import Path

from rich.console import Console

from compendium.commands.changes import PUBLISHED_DB
from compendium.provenance import built_from
from compendium.session import (
    MANIFEST_NAME,
    WrongExportSession,
    resolve_export_session,
)

# One folder for each Steam build. diffodil.toml reads the exports from here.
SAVED = Path("~/Documents/game-data/ancient-kingdoms")
STEAM_APP = 2241380

console = Console()


def _exporter_commit(repo_root: Path) -> str:
    """The last commit that changed the exporter, marked when it has uncommitted changes."""

    def git(*args: str) -> str:
        return subprocess.run(
            ["git", "-C", str(repo_root), *args, "--", "mods/DataExporter"],
            check=True,
            stdout=subprocess.PIPE,
            text=True,
        ).stdout.strip()

    commit = git("log", "-1", "--format=%H")
    return f"{commit}-dirty" if git("status", "--porcelain") else commit


def _steam_build(session_dir: Path) -> str:
    path = session_dir / MANIFEST_NAME
    build = json.loads(path.read_text(encoding="utf-8")).get("steam_build_id")
    if not isinstance(build, str) or not (build.isascii() and build.isdigit()):
        raise WrongExportSession(f"{path}: steam_build_id {build!r} is not a number")
    return build


def _is_from_build(db_path: Path, sessions: Path, build: str) -> bool:
    """Whether the export that a database was built from is still here and has this build."""
    session_id = built_from(db_path)[0] if db_path.is_file() else None
    return (
        session_id is not None
        and (sessions / session_id / MANIFEST_NAME).is_file()
        and _steam_build(sessions / session_id) == build
    )


def run(config: dict, repo_root: Path) -> None:
    """Save the active export, and the published database if it is from the same Steam build."""
    session_dir = resolve_export_session(repo_root / config["paths"]["export_dir"])
    manifest = json.loads((session_dir / MANIFEST_NAME).read_text(encoding="utf-8"))
    build = _steam_build(session_dir)
    version = {
        "game": "Ancient Kingdoms",
        "app": STEAM_APP,
        "build": build,
        "version": manifest["game_version"],
        "exported": manifest["completed_at"],
        "commit": _exporter_commit(repo_root),
    }

    saved = SAVED.expanduser()
    target = saved / build
    published = repo_root / config["paths"]["website_dir"] / "data" / PUBLISHED_DB
    if not _is_from_build(published, session_dir.parent, build):
        # A further export of a published build must not lose the database saved before.
        published = target / PUBLISHED_DB
    has_database = published.is_file()

    saved.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=f".{build}-", dir=saved) as temp_dir:
        new = Path(temp_dir) / "new"
        shutil.copytree(session_dir, new / "export")
        if has_database:
            shutil.copy2(published, new / PUBLISHED_DB)
        (new / "version.json").write_text(
            json.dumps(version, indent=2) + "\n", encoding="utf-8"
        )
        if target.exists():
            target.rename(Path(temp_dir) / "previous")
        new.rename(target)

    console.print(
        f"[green]OK[/green] Saved export {session_dir.name} of game version "
        f"{version['version']} in {target}"
    )
    if has_database:
        console.print(f"[green]OK[/green] Saved {PUBLISHED_DB} of the same build")
    else:
        console.print(
            f"[yellow]{PUBLISHED_DB} was left out, because it is not known to be from "
            f"build {build}.[/yellow] Run this again when the site shows this build."
        )
