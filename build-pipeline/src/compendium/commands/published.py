"""Checks for a computer without the game, such as GitHub's.

`citations check` compares each cited rule with the decompiled code and needs the game. It
records the result in the lockfile, so a checkout can still tell that every citation went
through it. The database names the inputs it was built from, so the same holds for the data.
"""

from pathlib import Path

from rich.console import Console
from rich.markup import escape

from compendium.citations import Lockfile, iter_citation_files, parse_file
from compendium.citations.lockfile import LOCKFILE_NAME
from compendium.config import get_curated_dir, get_repo_root
from compendium.provenance import built_from, inputs_digest

console = Console()


def unanchored(repo_root: Path) -> list[str]:
    """The places that cite a member of the game's code that the lockfile does not have."""
    anchored = {
        tuple(target.rsplit(":", 1))
        for target in Lockfile.load(repo_root / LOCKFILE_NAME).targets
    }
    found: list[str] = []
    for relative in iter_citation_files(repo_root):
        try:
            text = (repo_root / relative).read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        if "server-scripts" not in text:
            continue
        found += [
            f"{reference.source_path}:{reference.line}: {reference.file}:{reference.locator}"
            for reference in parse_file(relative, text)
            if not any(
                locator == reference.locator
                and f"/{script}".endswith(f"/{reference.file}")
                for script, locator in anchored
            )
        ]
    return found


def run(database: Path | None) -> int:
    repo_root = get_repo_root()
    missing = unanchored(repo_root)
    if missing:
        console.print(f"[red]{LOCKFILE_NAME} lacks these citations:[/red]")
        for place in missing:
            console.print(escape(f"  {place}"), soft_wrap=True)
        console.print("Run `compendium citations sync` on a computer with the game.")
        return 1
    if database is not None:
        _, inputs = built_from(database)
        if inputs != inputs_digest(repo_root, get_curated_dir(repo_root)):
            console.print(
                "[red]The published data was built with another pipeline or other curated "
                "data.[/red] Run `compendium build` and `pnpm release:data`."
            )
            return 1
    console.print("[green]OK[/green] Every citation is anchored")
    return 0
