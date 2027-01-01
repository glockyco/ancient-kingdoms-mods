"""Record what a database was built from, and tell whether it is still current."""

import hashlib
import sqlite3
from contextlib import closing
from pathlib import Path

TABLE = "build_info"


class StaleDatabase(Exception):
    """The database was not built from the current export and pipeline."""


def inputs_digest(repo_root: Path, curated_dir: Path) -> str:
    """A digest of every tracked file that shapes the database."""
    pipeline = repo_root / "build-pipeline"
    files = [
        repo_root / "redactions.toml",
        pipeline / "schema.sql",
        pipeline / "zone_shot_focal_points.json",
        *(pipeline / "src").rglob("*.py"),
        *curated_dir.rglob("*.json"),
    ]
    digest = hashlib.sha256()
    for path in sorted(path for path in files if path.is_file()):
        digest.update(f"{path.relative_to(repo_root).as_posix()}\0".encode())
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def record(conn: sqlite3.Connection, session_id: str, inputs: str) -> None:
    conn.execute(
        f"CREATE TABLE {TABLE} (session_id TEXT NOT NULL, inputs TEXT NOT NULL)"
    )
    conn.execute(f"INSERT INTO {TABLE} VALUES (?, ?)", (session_id, inputs))


def built_from(db_path: Path) -> tuple[str, str] | tuple[None, None]:
    """The export session and the inputs of a database, or nothing if it doesn't name them."""
    with closing(sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)) as conn:
        try:
            row = conn.execute(f"SELECT session_id, inputs FROM {TABLE}").fetchone()
        except sqlite3.OperationalError:
            row = None
    return row or (None, None)


def require_current(db_path: Path, session_id: str, inputs: str) -> None:
    """Raise `StaleDatabase` unless the database has exactly these inputs."""
    if not db_path.is_file():
        raise StaleDatabase(f"{db_path} does not exist. Run compendium build.")
    built_session, built_inputs = built_from(db_path)
    if built_session is None:
        raise StaleDatabase(
            f"{db_path} does not say what it was built from. Run compendium build."
        )
    if built_session != session_id:
        raise StaleDatabase(
            f"{db_path} was built from export {built_session}, but {session_id} is active. "
            "Run compendium build."
        )
    if built_inputs != inputs:
        raise StaleDatabase(
            f"{db_path} was built before the pipeline, the redactions or the curated "
            "data last changed. Run compendium build."
        )
