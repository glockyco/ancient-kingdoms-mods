"""The saved data of a game version is complete and belongs to one Steam build."""

import json
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest
from session_fixtures import SESSION_ID, write_session

from compendium import provenance
from compendium.commands import save
from compendium.session import WrongExportSession

CONFIG = {"paths": {"export_dir": "exported-data", "website_dir": "website"}}
OTHER_SESSION = "20261015T120000Z-5e6f7a8b"


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.setattr(save, "SAVED", tmp_path / "saved")
    monkeypatch.setattr(save, "_exporter_commit", lambda _: "abc")
    (tmp_path / "website" / "data").mkdir(parents=True)
    write_session(tmp_path / "exported-data", {"items.json": b"[1]"})
    return tmp_path


def _publish(repo: Path, session_id: str) -> bytes:
    path = repo / "website" / "data" / "published.db"
    path.unlink(missing_ok=True)
    with closing(sqlite3.connect(path)) as conn:
        provenance.record(conn, session_id, "inputs")
        conn.commit()
    return path.read_bytes()


def _edit_manifest(session_dir: Path, **values: object) -> None:
    path = session_dir / "manifest.json"
    path.write_text(json.dumps(json.loads(path.read_text()) | values))


def test_saves_the_export_with_its_version_and_database(repo: Path) -> None:
    database = _publish(repo, SESSION_ID)
    save.run(CONFIG, repo)
    target = repo / "saved" / "123456"
    assert json.loads((target / "version.json").read_text()) == {
        "game": "Ancient Kingdoms",
        "app": 2241380,
        "build": "123456",
        "version": "0.9.35.0",
        "exported": "2026-10-16T23:16:00Z",
        "commit": "abc",
    }
    assert (target / "export" / "items.json").read_bytes() == b"[1]"
    assert (target / "published.db").read_bytes() == database


def test_a_second_export_replaces_the_first_and_keeps_the_database(repo: Path) -> None:
    database = _publish(repo, SESSION_ID)
    save.run(CONFIG, repo)
    # The published database is from an export that is no longer here.
    _publish(repo, OTHER_SESSION)
    session_dir = repo / "exported-data" / "sessions" / SESSION_ID
    (session_dir / "items.json").unlink()
    write_session(repo / "exported-data", {"npcs.json": b"[2]"})
    save.run(CONFIG, repo)
    target = repo / "saved" / "123456"
    assert {path.name for path in (target / "export").iterdir()} == {
        "manifest.json",
        "npcs.json",
    }
    assert (target / "published.db").read_bytes() == database
    assert [path.name for path in (repo / "saved").iterdir()] == ["123456"]


@pytest.mark.parametrize(("build", "saved"), [("123456", True), ("111111", False)])
def test_a_database_of_another_export_needs_the_same_build(
    repo: Path, build: str, saved: bool
) -> None:
    sessions = repo / "exported-data" / "sessions"
    (sessions / OTHER_SESSION).mkdir()
    (sessions / OTHER_SESSION / "manifest.json").write_text("{}")
    _edit_manifest(sessions / OTHER_SESSION, steam_build_id=build)
    _publish(repo, OTHER_SESSION)
    save.run(CONFIG, repo)
    assert (repo / "saved" / "123456" / "published.db").exists() is saved


@pytest.mark.parametrize("build", [None, "", "../123", "unknown"])
def test_an_export_without_a_build_number_is_refused(
    repo: Path, build: str | None
) -> None:
    session_dir = repo / "exported-data" / "sessions" / SESSION_ID
    _edit_manifest(session_dir, steam_build_id=build)
    with pytest.raises(WrongExportSession, match="steam_build_id"):
        save.run(CONFIG, repo)
    assert not (repo / "saved").exists()
