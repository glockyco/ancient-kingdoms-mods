"""Verify Source: citations against the local decompiled snapshot."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass
from difflib import unified_diff
from pathlib import Path

from rich.console import Console
from rich.markup import escape
from rich.table import Table
from rich.text import Text

from compendium.citations import (
    AmbiguousCitationError,
    Lockfile,
    Reference,
    Snapshot,
    UnresolvedCitationError,
    digest,
    iter_citation_files,
    parse_file,
)
from compendium.citations.lockfile import LOCKFILE_NAME
from compendium.citations.snapshot import SNAPSHOT_METADATA
from compendium.config import get_repo_root

console = Console()

# The citation path. A symlink to the current entry in the store below.
SNAPSHOT_DIR = "server-scripts"
# One entry per decompiled assembly, named `steam-<build id>-<digest>`.
STORE_DIR = ".decompiled"
MODS_DIR = "mods"

_SOURCE_TEXT_RE = re.compile(r"\b[Ss]ources?:\s*(\S.*)")
_SCRIPT_RE = re.compile(r"(?:\w[\w.]*/)*\w+\.cs\b")


@dataclass
class Target:
    """A distinct cited member, with every reference that points at it."""

    key: str
    rel: str
    locator: str | None
    references: list[Reference]
    status: str = "ok"
    detail: str = ""
    sha256: str | None = None


def _collect_references(repo_root: Path) -> list[Reference]:
    references: list[Reference] = []
    for relative in iter_citation_files(repo_root):
        path = repo_root / relative
        try:
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        if "server-scripts" not in text:
            continue
        references.extend(parse_file(relative, text))
    return references


def _build_targets(snapshot: Snapshot, references: list[Reference]) -> list[Target]:
    """Group references into distinct targets, resolving each cited path once."""
    targets: dict[str, Target] = {}
    resolutions: dict[str, tuple[str | None, str, str]] = {}

    for reference in references:
        if reference.file not in resolutions:
            try:
                resolutions[reference.file] = (
                    snapshot.resolve(reference.file),
                    "ok",
                    "",
                )
            except AmbiguousCitationError as error:
                resolutions[reference.file] = (
                    None,
                    "ambiguous",
                    ", ".join(error.candidates),
                )
            except UnresolvedCitationError:
                resolutions[reference.file] = (None, "unresolved", "no such script")

        rel, status, detail = resolutions[reference.file]
        key = (
            f"{rel or reference.file}:{reference.locator}"
            if reference.locator
            else (rel or reference.file)
        )
        target = targets.get(key)
        if target is None:
            target = Target(
                key=key,
                rel=rel or reference.file,
                locator=reference.locator,
                references=[],
                status=status,
                detail=detail,
            )
            targets[key] = target
        target.references.append(reference)

    return sorted(targets.values(), key=lambda target: target.key)


def _classify(snapshot: Snapshot, target: Target) -> None:
    """Hash the cited member, or record why the citation names none."""
    if target.status != "ok":
        return
    if target.locator is None:
        target.status = "file-only"
        target.detail = "name the member, so a change to it is noticed"
        return
    if target.references[0].is_line_number:
        target.status = "line-number"
        target.detail = "name the member instead, because lines move with every update"
        return
    code = snapshot.member(target.rel, target.locator)
    if not code:
        target.status = "unresolved"
        target.detail = f"{target.rel} declares no {target.locator!r}"
        return
    target.sha256 = digest(code)


def _unchecked_mod_sources(repo_root: Path, snapshot: Snapshot) -> list[Target]:
    """Return the `Source:` comments in mods/ that name code the check never reads."""
    targets: list[Target] = []
    for path in iter_citation_files(repo_root):
        if path.parts[0] != MODS_DIR or path.suffix != ".cs":
            continue
        text = (repo_root / path).read_text(encoding="utf-8")
        for number, line in enumerate(text.splitlines(), start=1):
            match = _SOURCE_TEXT_RE.search(line)
            if match is None:
                continue
            source = match.group(1)
            script = _SCRIPT_RE.match(source)
            if "website/" in source:
                status = "website"
                detail = "cite the game code that the website file is based on"
            elif script and snapshot.has(script.group()):
                status = "no-prefix"
                detail = f"write {SNAPSHOT_DIR}/{script.group()}, so it is checked"
            else:
                continue
            reference = Reference(source, None, path.as_posix(), number)
            targets.append(Target(source, source, None, [reference], status, detail))
    return targets


def _compare(target: Target, recorded: str | None) -> None:
    """Compare a member's code with the hash that the lockfile records."""
    if target.status != "ok" or target.sha256 == recorded:
        return
    target.status = "changed"
    target.detail = (
        "not in lockfile; run 'citations sync'"
        if recorded is None
        else "this declaration changed since it was anchored"
    )


def _print_summary(targets: list[Target], title: str) -> None:
    counts = Counter(target.status for target in targets)
    table = Table(title=title, show_header=True, header_style="bold cyan")
    table.add_column("Status", style="white")
    table.add_column("Targets", justify="right")
    for status in sorted(counts):
        style = "green" if status == "ok" else "red"
        table.add_row(f"[{style}]{status}[/]", f"{counts[status]:,}")
    table.add_row("[bold]total[/bold]", f"[bold]{len(targets):,}[/bold]")
    console.print()
    console.print(table)


def _print_targets(targets: list[Target]) -> None:
    """Print each failing target with every place that cites it."""
    console.print()
    for target in targets:
        console.print(
            f"  [red]{target.status:<12}[/red] {escape(target.key)}"
            f"  [dim]{escape(target.detail)}[/dim]",
            soft_wrap=True,
        )
        for place in dict.fromkeys(
            f"{reference.source_path}:{reference.line}"
            for reference in target.references
        ):
            console.print(f"      [dim]{escape(place)}[/dim]", soft_wrap=True)


def _tool_mismatch(snapshot: Snapshot, lock: Lockfile) -> str | None:
    """Detect a snapshot produced by a different decompiler than the lockfile."""
    recorded = lock.ilspycmd_version
    actual = snapshot.identity.ilspycmd_version
    if recorded is None or actual is None or recorded == actual:
        return None
    return (
        f"snapshot was produced by ilspycmd {actual} but the lockfile was "
        f"anchored with {recorded}; regenerate with the pinned version, or "
        f"review the tool bump and re-anchor with 'citations sync'"
    )


def _snapshot_missing(snapshot_root: Path) -> int:
    console.print(f"[red]Error:[/red] Snapshot not found: {snapshot_root}")
    console.print("Run [cyan]scripts/update-server-scripts.sh[/cyan] first")
    return 1


def _lockfile_missing() -> int:
    console.print(f"[red]Error:[/red] {LOCKFILE_NAME} not found")
    console.print("Run [cyan]compendium citations sync[/cyan]")
    return 1


def _load(repo_root: Path) -> tuple[Snapshot, list[Target]] | None:
    snapshot_root = repo_root / SNAPSHOT_DIR
    if not snapshot_root.is_dir():
        _snapshot_missing(snapshot_root)
        return None
    snapshot = Snapshot(snapshot_root)
    targets = _build_targets(snapshot, _collect_references(repo_root))
    for target in targets:
        _classify(snapshot, target)
    return snapshot, targets


def _check(repo_root: Path) -> int:
    loaded = _load(repo_root)
    if loaded is None:
        return 1
    snapshot, targets = loaded

    lock_path = repo_root / LOCKFILE_NAME
    if not lock_path.exists():
        return _lockfile_missing()
    lock = Lockfile.load(lock_path)

    mismatch = _tool_mismatch(snapshot, lock)
    if mismatch is not None:
        console.print(f"[red]Error (tool-mismatch):[/red] {mismatch}")
        return 1

    for target in targets:
        _compare(target, lock.targets.get(target.key))
    targets += _unchecked_mod_sources(repo_root, snapshot)

    _print_summary(targets, "Citation Provenance")

    failing = [target for target in targets if target.status != "ok"]
    if failing:
        _print_targets(failing)
        console.print()
        console.print(f"[red]{len(failing)} citation(s) need attention.[/red]")
        if any(target.key in lock.targets for target in failing):
            console.print("Run [cyan]compendium citations review[/cyan] for the diffs.")
        return 1
    console.print()
    console.print("[green]All citations verified.[/green]")
    return 0


def _sync(repo_root: Path) -> int:
    loaded = _load(repo_root)
    if loaded is None:
        return 1
    snapshot, targets = loaded

    identity = snapshot.identity
    if not identity.game_version:
        console.print(
            f"[red]Error:[/red] {SNAPSHOT_DIR}/{SNAPSHOT_METADATA} names no "
            "game_version, so the anchors cannot say which game they describe"
        )
        return 1

    broken = [target for target in targets if target.sha256 is None]
    if broken:
        console.print(
            f"[red]Error:[/red] {len(broken)} citation(s) name no member of the "
            f"snapshot. {LOCKFILE_NAME} is unchanged."
        )
        _print_targets(broken)
        return 1

    lock_path = repo_root / LOCKFILE_NAME
    Lockfile(
        game_version=identity.game_version,
        ilspycmd_version=identity.ilspycmd_version,
        steam_build_id=identity.steam_build_id,
        targets={target.key: target.sha256 for target in targets if target.sha256},
    ).save(lock_path)
    console.print(
        f"Anchored {len(targets):,} citation target(s) at {identity.game_version} in "
        f"[cyan]{lock_path}[/cyan]"
    )
    return 0


def _stored_snapshots(repo_root: Path) -> dict[str, Snapshot]:
    """Return the stored decompiles by the Steam build they record."""
    store = repo_root / STORE_DIR
    entries = sorted(store.iterdir()) if store.is_dir() else []
    snapshots = (Snapshot(entry) for entry in entries if entry.is_dir())
    return {
        build: snapshot
        for snapshot in snapshots
        if (build := snapshot.identity.steam_build_id) is not None
    }


def _member_code(snapshot: Snapshot, rel: str, name: str) -> list[str]:
    """Return a member's code, or nothing if the snapshot does not declare it."""
    try:
        return snapshot.member(snapshot.resolve(rel), name)
    except LookupError:
        return []


def _print_diff(old: list[str], new: list[str], old_name: str, new_name: str) -> None:
    styles = {"+": "green", "-": "red", "@": "cyan"}
    for line in unified_diff(old, new, old_name, new_name, lineterm=""):
        console.print(Text(line, style=styles.get(line[0], "")), soft_wrap=True)


def _review(repo_root: Path, old_build: str | None) -> int:
    """Print the diff of each cited member that changed, then the claims on it."""
    snapshot_root = repo_root / SNAPSHOT_DIR
    if not snapshot_root.is_dir():
        return _snapshot_missing(snapshot_root)
    snapshot = Snapshot(snapshot_root)
    if old_build is None:
        lock_path = repo_root / LOCKFILE_NAME
        if not lock_path.exists():
            return _lockfile_missing()
        old_build = Lockfile.load(lock_path).steam_build_id

    current = snapshot.identity
    if old_build == current.steam_build_id:
        console.print(
            f"{LOCKFILE_NAME} already describes Steam build {old_build}, which is "
            f"in {SNAPSHOT_DIR}/. Pass --old-build to compare with an older one."
        )
        return 0
    stored = _stored_snapshots(repo_root)
    old_snapshot = stored.get(old_build or "")
    if old_snapshot is None:
        console.print(
            f"[red]Error:[/red] {STORE_DIR}/ holds no decompile of Steam build "
            f"{old_build}. It holds: {', '.join(stored) or 'none'}."
        )
        return 1

    old_version = old_snapshot.identity.game_version
    changed = 0
    places = 0
    for target in _build_targets(snapshot, _collect_references(repo_root)):
        if target.locator is None or target.references[0].is_line_number:
            continue
        old = _member_code(old_snapshot, target.rel, target.locator)
        new = _member_code(snapshot, target.rel, target.locator)
        if digest(old) == digest(new):
            continue
        console.print()
        console.rule(escape(target.key), align="left")
        _print_diff(
            old,
            new,
            f"{target.key} ({old_version})",
            f"{target.key} ({current.game_version})",
        )
        console.print()
        claims = {
            f"{reference.source_path}:{reference.line}": reference.claim
            for reference in target.references
        }
        for place, claim in claims.items():
            console.print(Text(place, style="bold"), Text(claim), soft_wrap=True)
        changed += 1
        places += len(claims)
    console.print()
    console.print(
        f"{changed} cited member(s) changed from {old_version} to "
        f"{current.game_version}, cited in {places} place(s)."
    )
    return 0


def run(
    config: dict,
    action: str,
    *,
    old_build: str | None = None,
) -> int:
    """Run a citations action. Returns a process exit code."""
    del config
    repo_root = get_repo_root()
    if action == "check":
        return _check(repo_root)
    if action == "sync":
        return _sync(repo_root)
    if action == "review":
        return _review(repo_root, old_build)
    console.print(f"[red]Error:[/red] unknown action {action!r}")
    return 1
