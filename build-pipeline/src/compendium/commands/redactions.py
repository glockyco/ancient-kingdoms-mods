"""Record and verify what redaction removes.

`check` recomputes the decisions from the export and compares them against the
committed ledger. It loads the exports into a temporary database and stops at
the point the closure runs, so it reaches the same answer as a build without
writing the published database.
"""

import json
import tempfile
from pathlib import Path

from rich.console import Console
from rich.table import Table

from compendium.commands.tiles import blanked_areas_digest, load_excluded_zones
from compendium.config import get_curated_dir, get_repo_root
from compendium.db import create_database
from compendium.denormalizers import run_before_closure
from compendium.redactions import challenge, closure, verify
from compendium.redactions.config import load_redactions
from compendium.redactions.ledger import (
    LEDGER_NAME,
    Entry,
    Ledger,
    UnknownKeySpace,
    compare,
)
from compendium.session import resolve_export_session

console = Console()

BUILD_OUTPUT_PARTS = ("client", "prerendered", "server")


def _removals(
    repo_root: Path, config: dict
) -> tuple[list[closure.Removal], dict[str, int], dict[str, int], dict[str, int]]:
    """The removals the current export and configuration produce."""
    from compendium.loaders import load_all

    export_root = repo_root / config["paths"]["export_dir"]
    session_dir = resolve_export_session(export_root)
    curated_dir = get_curated_dir(repo_root)
    schema_path = repo_root / "build-pipeline" / "schema.sql"

    with tempfile.TemporaryDirectory() as directory:
        conn = create_database(Path(directory) / "recompute.db", schema_path)
        try:
            # Without a static directory the loaders record their manifest rows
            # and write no file, so this reads the export without publishing.
            load_all(conn, session_dir, curated_dir)
            redactions, suppressed, hidden_crafting, withheld = run_before_closure(conn)
            removals, _ = closure.decide(conn, redactions)
        finally:
            conn.close()

    return removals, suppressed, hidden_crafting, withheld


def _recompute(repo_root: Path, config: dict) -> Ledger:
    """Work out what the current export and configuration remove."""
    removals, suppressed, hidden_crafting, withheld = _removals(repo_root, config)

    return Ledger(
        removed={
            removal.key: Entry(
                key=removal.key,
                mechanism=removal.mechanism,
                reason=removal.reason,
                distance=removal.distance,
                via=tuple(removal.via),
            )
            for removal in removals
        },
        suppressed_zones=suppressed,
        hidden_crafting=hidden_crafting,
        withheld_challenges=withheld,
    )


def _ledger_path(repo_root: Path) -> Path:
    return repo_root / LEDGER_NAME


def _read_ledger(repo_root: Path) -> Ledger | None:
    """The recorded ledger, or None with the reason printed."""
    try:
        recorded = Ledger.read(_ledger_path(repo_root))
    except UnknownKeySpace as unusable:
        console.print(f"[red]{unusable}[/red]")
        return None
    if recorded is None:
        console.print(f"[red]No {LEDGER_NAME}. Run `compendium redactions sync`.[/red]")
    return recorded


def _summarise(ledger: Ledger) -> None:
    counts: dict[str, int] = {}
    for entry in ledger.removed.values():
        counts[entry.mechanism] = counts.get(entry.mechanism, 0) + 1

    table = Table(title="Redaction ledger")
    table.add_column("Mechanism")
    table.add_column("Entities", justify="right")
    for mechanism in sorted(counts):
        table.add_row(mechanism, str(counts[mechanism]))
    table.add_row("[bold]total", f"[bold]{len(ledger.removed)}")
    console.print(table)

    for zone, cleared in sorted(ledger.suppressed_zones.items()):
        console.print(f"  positions suppressed in {zone}: {cleared} values")
    for item, removed in sorted(ledger.hidden_crafting.items()):
        console.print(f"  crafting hidden for {item}: {removed} recipes")
    for family, cleared in sorted(ledger.withheld_challenges.items()):
        console.print(f"  challenge values withheld for {family}: {cleared}")


def _check(repo_root: Path, config: dict) -> int:
    recorded = _read_ledger(repo_root)
    if recorded is None:
        return 1

    current = _recompute(repo_root, config)
    differences = compare(recorded, current)

    if not differences:
        console.print(
            f"[green]OK[/green] {len(recorded.removed)} recorded removals match "
            "the current data"
        )
        return 0

    console.print(f"[red]{len(differences)} decisions differ from {LEDGER_NAME}[/red]")
    for difference in differences:
        console.print(f"  {difference}")
    console.print("\nRun `compendium redactions sync` to accept these changes.")
    return 1


def _sync(repo_root: Path, config: dict, game_version: str) -> int:
    # The version is required rather than inherited from the ledger. Carrying the
    # recorded value forward stamped decisions taken against one export with the
    # version of an older one, and nothing reported the difference.
    path = _ledger_path(repo_root)

    current = _recompute(repo_root, config)
    current.game_version = game_version
    current.write(path)

    console.print(f"[green]Wrote[/green] {path.name} for game {game_version}")
    _summarise(current)
    return 0


def _scan_identifiers(repo_root: Path, config: dict) -> set[str]:
    """What the verification must not find, in the form published data carries it.

    These are the published identifiers of the current removals, and never the
    recorded ledger's keys: a placement is recorded under where it stands, and a
    ledger that has not been synced names the previous removals.
    """
    removals, _, _, _ = _removals(repo_root, config)
    return {removal.entity_id for removal in removals}


def _tiles_are_current(manifest_path: Path, session_dir: Path) -> bool:
    """Whether the published tiles blank the zones that are withheld now.

    Only `compendium tiles` draws the tiles, so a zone withheld later stays
    visible in them until it runs again.
    """
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    expected = blanked_areas_digest(load_excluded_zones(session_dir))
    return manifest.get("blanked_areas") == expected


def _verify(repo_root: Path, config: dict) -> int:
    """Scan the surfaces the website build produces after the pipeline exits.

    The identifiers come from the removals the current data produces, in the
    form the published data carries them. Taking them from the recorded ledger
    made the proof conditional on the ledger being synced, which is exactly when
    it is not: during the 0.9.31.0 update this reported a clean result while two
    unreleased armour set bonuses were published, because the recorded set
    predated them.

    A surface that is not built fails the check, because nothing proved it.
    """
    identifiers = _scan_identifiers(repo_root, config)
    website_dir = repo_root / config["paths"]["website_dir"]
    search_index = website_dir / "data" / "search-index.json"
    images = website_dir / "static" / "images"
    output = website_dir / ".svelte-kit" / "output"
    tiles_manifest = output / "client" / "tiles" / "tiles-manifest.json"
    session_dir = resolve_export_session(repo_root / config["paths"]["export_dir"])

    findings: list[verify.Finding] = []
    missing: list[str] = []

    if search_index.exists():
        findings += verify.search_index_findings(search_index, identifiers)
    else:
        missing.append("search index")

    if images.exists():
        findings += verify.path_findings(images, identifiers)
    else:
        missing.append("static/images")

    findings += verify.path_findings(output, identifiers, "build output")
    findings += verify.content_findings(
        output,
        identifiers,
        tuple(suffix for suffix in challenge.TEXT_SUFFIXES if suffix != ".gz"),
        "build output",
    )
    findings += verify.compressed_findings(output, identifiers, "build output")
    missing += [
        f"build output/{part}"
        for part in BUILD_OUTPUT_PARTS
        if not (output / part).exists()
    ]

    stale_tiles = False
    if tiles_manifest.exists():
        stale_tiles = not _tiles_are_current(tiles_manifest, session_dir)
    else:
        missing.append("map tiles")

    # Withheld challenge content has no identifier to find, so its own gate reads the
    # raw export and the policy, and scans every surface including the browser copies.
    policy = load_redactions().challenge_policy
    challenge_findings, not_built = challenge.verify_surfaces(
        website_dir, session_dir, policy
    )
    findings += challenge_findings
    missing += [surface for surface in not_built if surface not in missing]

    surviving = verify.report(findings, load_redactions().allowances)
    if surviving:
        console.print(f"[red]{len(surviving)} published values name removed content")
        for finding in sorted(surviving, key=str)[:40]:
            console.print(f"  {finding}")
    for surface in missing:
        console.print(f"[red]Not checked:[/red] {surface} is not built")
    if stale_tiles:
        console.print(
            "[red]The map tiles do not blank the zones that are withheld now.[/red] "
            "Run `compendium tiles`, then build the website again."
        )
    if surviving or missing or stale_tiles:
        return 1

    console.print(
        f"[green]OK[/green] no published surface names any of "
        f"{len(identifiers)} removed entities"
    )
    return 0


def run(
    config: dict,
    action: str,
    *,
    game_version: str | None = None,
) -> int:
    """Run a redactions action. Returns a process exit code."""
    repo_root = get_repo_root()

    if action == "check":
        return _check(repo_root, config)
    if action == "verify":
        return _verify(repo_root, config)
    if action == "sync":
        if not game_version:
            console.print("[red]Error:[/red] --game-version is required")
            return 1
        return _sync(repo_root, config, game_version)

    console.print(f"[red]Unknown action: {action}[/red]")
    return 1
