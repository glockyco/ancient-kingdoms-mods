"""Main CLI entry point for the Ancient Kingdoms Compendium build pipeline."""

from pathlib import Path

import typer
from rich.console import Console

from compendium.config import load_config

app = typer.Typer(
    name="compendium",
    help="Ancient Kingdoms Compendium - Build Pipeline",
    add_completion=False,
)

console = Console()


@app.callback()
def main(
    ctx: typer.Context,
    config: Path | None = typer.Option(
        None,
        "--config",
        help="Path to config file (default: config.toml in repository root)",
        exists=True,
        dir_okay=False,
    ),
):
    """Ancient Kingdoms Compendium build pipeline."""
    # These commands read the checkout only and run in CI without config.toml.
    if ctx.invoked_subcommand in {"docs", "game-build"}:
        return

    # Load configuration and store in context for commands
    try:
        cfg = load_config(config)
        ctx.obj = cfg
    except FileNotFoundError as e:
        console.print(f"[red]Error:[/red] {e}")
        raise typer.Exit(1)
    except Exception as e:  # noqa: BLE001 - CLI boundary: any config error becomes a clean exit
        console.print(f"[red]Error loading config:[/red] {e}")
        raise typer.Exit(1)


@app.command()
def build(
    ctx: typer.Context,
    check: bool = typer.Option(
        False,
        "--check",
        help="Only check that the built database, the map and the game versions are current.",
    ),
):
    """Build SQLite database from JSON exports."""
    from compendium.commands import build as build_cmd
    from compendium.map_world import StaleMap
    from compendium.provenance import StaleDatabase
    from compendium.versions import VersionMismatch

    if not check:
        build_cmd.run(ctx.obj)
        return
    try:
        build_cmd.check(ctx.obj)
    except (StaleDatabase, StaleMap, VersionMismatch) as error:
        console.print(f"[red]Error:[/red] {error}")
        raise typer.Exit(1) from error


@app.command()
def tiles(
    ctx: typer.Context,
    accept_world: bool = typer.Option(
        False,
        "--accept-world",
        help="Only record that the screenshots still show the world of the active export.",
    ),
):
    """Generate map tile pyramid from screenshots."""
    from compendium.commands import tiles as tiles_cmd
    from compendium.map_world import StaleMap

    try:
        tiles_cmd.run(ctx.obj, accept_world=accept_world)
    except StaleMap as error:
        console.print(f"[red]Error:[/red] {error}")
        raise typer.Exit(1) from error


@app.command()
def stats(ctx: typer.Context):
    """Show database statistics."""
    from compendium.commands import stats as stats_cmd

    stats_cmd.run(ctx.obj)


@app.command()
def changes(
    ctx: typer.Context,
    table: str | None = typer.Argument(
        None, help="List every change of this table instead of the overview."
    ),
    check: bool = typer.Option(
        False, "--check", help="Fail on warnings that nobody accepted yet."
    ),
    accept: bool = typer.Option(
        False, "--accept", help="Accept the current warnings after explaining them."
    ),
):
    """Compare the built database with the one the live site uses."""
    from compendium.commands import changes as changes_cmd

    if table and (check or accept):
        raise typer.BadParameter("--check and --accept look at every table.")
    raise typer.Exit(changes_cmd.run(ctx.obj, table, check=check, accept=accept))


citations_app = typer.Typer(
    help="Verify Source: citations against the local decompiled snapshot."
)
app.add_typer(citations_app, name="citations")


@citations_app.command("check")
def citations_check(ctx: typer.Context):
    """Verify every citation against server-scripts/ and the lockfile."""
    from compendium.commands import citations as citations_cmd

    raise typer.Exit(citations_cmd.run(ctx.obj, "check"))


@citations_app.command("sync")
def citations_sync(
    ctx: typer.Context,
    game_version: str = typer.Option(
        ...,
        "--game-version",
        help="Game version the current server-scripts/ snapshot came from",
    ),
):
    """Re-anchor citations.lock.json from the current snapshot."""
    from compendium.commands import citations as citations_cmd

    raise typer.Exit(citations_cmd.run(ctx.obj, "sync", game_version=game_version))


@citations_app.command("review")
def citations_review(
    ctx: typer.Context,
    old_build: str | None = typer.Option(
        None,
        "--old-build",
        help="Compare with this stored Steam build instead of the lockfile's.",
    ),
):
    """Print each cited member that changed since the lockfile, with its claims."""
    from compendium.commands import citations as citations_cmd

    raise typer.Exit(citations_cmd.run(ctx.obj, "review", old_build=old_build))


@citations_app.command("fix")
def citations_fix(ctx: typer.Context):
    """Rewrite locators for citations whose code merely moved."""
    from compendium.commands import citations as citations_cmd

    raise typer.Exit(citations_cmd.run(ctx.obj, "fix"))


@citations_app.command("suggest")
def citations_suggest(ctx: typer.Context):
    """Propose fixes for suspect citations using archived snapshots."""
    from compendium.commands import citations as citations_cmd

    raise typer.Exit(citations_cmd.run(ctx.obj, "suggest"))


game_build_app = typer.Typer(help="Check whether Steam has released a new game build.")
app.add_typer(game_build_app, name="game-build")


@game_build_app.command("check")
def game_build_check(
    public: str | None = typer.Option(
        None, "--public", help="Use this public build ID instead of querying Steam."
    ),
    recorded: str | None = typer.Option(
        None, "--recorded", help="Use this recorded build ID instead of the lockfile."
    ),
    steamcmd: str = typer.Option(
        "steamcmd", "--steamcmd", help="Path to the steamcmd executable."
    ),
    dry_run: bool = typer.Option(
        False, "--dry-run", help="Print the alert without calling GitHub."
    ),
):
    """Report a new public build in the open game-update issue."""
    from compendium.commands import game_build as game_build_cmd

    raise typer.Exit(
        game_build_cmd.run(
            public=public, recorded=recorded, steamcmd=steamcmd, dry_run=dry_run
        )
    )


classes_app = typer.Typer(
    help="Verify curated class metadata against the decompiled snapshot."
)
app.add_typer(classes_app, name="classes")


@classes_app.command("check-races")
def classes_check_races(ctx: typer.Context):
    """Compare each class's compatible races against the character creator."""
    from compendium.commands import class_races as class_races_cmd

    raise typer.Exit(class_races_cmd.run(ctx.obj))


redactions_app = typer.Typer(
    help="Record and verify what redaction removes from the compendium."
)
app.add_typer(redactions_app, name="redactions")


@redactions_app.command("check")
def redactions_check(ctx: typer.Context):
    """Compare the recorded redaction decisions against the current data."""
    from compendium.commands import redactions as redactions_cmd

    raise typer.Exit(redactions_cmd.run(ctx.obj, "check"))


@redactions_app.command("sync")
def redactions_sync(ctx: typer.Context):
    """Rewrite redactions.lock.json from the current export."""
    from compendium.commands import redactions as redactions_cmd

    raise typer.Exit(redactions_cmd.run(ctx.obj, "sync"))


@redactions_app.command("verify")
def redactions_verify(ctx: typer.Context):
    """Scan every published surface for identifiers of removed content."""
    from compendium.commands import redactions as redactions_cmd

    raise typer.Exit(redactions_cmd.run(ctx.obj, "verify"))


docs_app = typer.Typer(help="Check repository documentation references and structure.")
app.add_typer(docs_app, name="docs")


@docs_app.command("check")
def docs_check():
    """Check tracked Markdown references and documentation structure."""
    from compendium.commands import docs as docs_cmd

    raise typer.Exit(docs_cmd.run())


if __name__ == "__main__":
    app()
