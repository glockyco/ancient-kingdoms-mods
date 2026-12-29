"""Build command - converts JSON exports to SQLite database.

This module orchestrates the build pipeline:
1. Creates the database from schema
2. Loads all data from JSON exports
3. Runs denormalizations to create derived fields
"""

import shutil
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

from rich.console import Console

from compendium.config import get_curated_dir, get_repo_root
from compendium.db import create_database
from compendium.denormalizers import run_all as denormalize_all
from compendium.loaders import load_all
from compendium.map_world import require_current_map
from compendium.provenance import inputs_digest, record, require_current
from compendium.redactions import challenge, verify
from compendium.redactions.config import load_redactions
from compendium.redactions.references import resolve
from compendium.session import resolve_export_session
from compendium.versions import require_one_version
from compendium.visual_assets import reconcile
from compendium.zone_artwork import (
    publish_market_maps,
    publish_shrine_maps,
    publish_zone_thumbnails,
)
from compendium.zone_shots import publish_zone_shots

console = Console()


def _publish_staged_outputs(
    stage_root: Path,
    static_dir: Path,
    db_path: Path,
) -> None:
    outputs = ((stage_root / "static" / "images", static_dir / "images"),)
    backups: list[tuple[Path, Path]] = []
    installed: list[Path] = []
    try:
        # A crash between atomic renames can expose outputs from different builds
        # and leave staging files behind. A versioned consumer is needed for crash safety.
        for index, (staged, live) in enumerate(outputs):
            if live.exists():
                backup = stage_root / f"previous-{index}"
                live.replace(backup)
                backups.append((backup, live))
            staged.replace(live)
            installed.append(live)
        (stage_root / db_path.name).replace(db_path)
    except Exception:
        for live in reversed(installed):
            if live.is_dir():
                shutil.rmtree(live)
            else:
                live.unlink()
        for backup, live in reversed(backups):
            backup.replace(live)
        raise


def check(config: dict) -> None:
    """Raise unless the database, the map and every game version match the active export."""
    repo_root = get_repo_root()
    export_root = repo_root / config["paths"]["export_dir"]
    session_dir = resolve_export_session(export_root)
    db_path = (
        repo_root
        / config["paths"]["website_dir"]
        / "data"
        / config["build_pipeline"]["db_name"]
    )
    require_current(
        db_path,
        session_dir.name,
        inputs_digest(repo_root, get_curated_dir(repo_root)),
    )
    require_current_map(session_dir, export_root / "screenshots")
    version = require_one_version(repo_root, session_dir)
    console.print(
        f"[green]OK[/green] {db_path.name} and the map match export {session_dir.name} "
        f"of game version {version}"
    )


def run(config: dict) -> None:
    """Build SQLite database from JSON exports.

    Args:
        config: Configuration dictionary from config.toml
    """
    repo_root = get_repo_root()
    export_root = repo_root / config["paths"]["export_dir"]
    session_dir = resolve_export_session(export_root)
    curated_dir = get_curated_dir(repo_root)
    inputs = inputs_digest(repo_root, curated_dir)
    website_dir = repo_root / config["paths"]["website_dir"]
    static_dir = website_dir / "static"
    # The database is a build input, not a published file. Keeping it out of
    # static/ stops it from being served verbatim at a stable, unhashed URL,
    # which cannot be cached immutably. The web build gzips it and gives it a
    # content-hashed name. Images stay in static/ because pages link to them
    # directly.
    data_dir = website_dir / "data"
    schema_path = repo_root / "build-pipeline" / "schema.sql"

    static_dir.mkdir(parents=True, exist_ok=True)
    data_dir.mkdir(parents=True, exist_ok=True)
    db_path = data_dir / config["build_pipeline"]["db_name"]

    console.print("[bold]Building database from JSON exports...[/bold]\n")

    with tempfile.TemporaryDirectory(
        prefix=".compendium-build-", dir=data_dir
    ) as temp_dir:
        stage_root = Path(temp_dir)
        temp_db_path = stage_root / db_path.name
        stage_static_dir = stage_root / "static"
        conn = create_database(temp_db_path, schema_path)
        try:
            load_all(conn, session_dir, curated_dir, stage_static_dir)

            console.print()
            subject = denormalize_all(conn)
            publish_zone_thumbnails(conn, session_dir, export_root, stage_static_dir)
            publish_shrine_maps(conn, session_dir, export_root, stage_static_dir)
            publish_market_maps(conn, session_dir, export_root, stage_static_dir)
            publish_zone_shots(
                conn,
                export_root,
                stage_static_dir,
                repo_root / "build-pipeline" / "zone_shot_focal_points.json",
            )
            reconcile(conn, stage_static_dir)

            # Verify after every step that removes published content.
            verify.check(conn, subject, resolve(conn), stage_static_dir / "images")
            challenge.check_database(
                conn, load_redactions().challenge_policy, session_dir
            )
            record(conn, session_dir.name, inputs)
            conn.commit()
        except Exception as e:
            console.print(f"\n[bold red]Error building database:[/bold red] {e}")
            raise
        finally:
            conn.close()

        # VACUUM and ANALYZE require no active transaction.
        with closing(
            sqlite3.connect(temp_db_path, isolation_level=None)
        ) as vacuum_conn:
            vacuum_conn.execute("VACUUM")
            console.print("  [green]OK[/green] Vacuumed database")
            vacuum_conn.execute("ANALYZE")
            console.print("  [green]OK[/green] Analyzed query statistics")

        (stage_static_dir / "images").mkdir(parents=True, exist_ok=True)
        _publish_staged_outputs(stage_root, static_dir, db_path)

    console.print(
        f"\n[bold green]OK Database built successfully:[/bold green] {db_path}"
    )
