"""The comparison of a new database with the published one."""

import sqlite3
from pathlib import Path

from compendium.commands import changes
from compendium.commands.changes import compare


def _database(path: Path, rows: list[tuple], pictures: list[str]) -> Path:
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE items (id TEXT PRIMARY KEY, name TEXT, slot TEXT)")
    conn.execute(
        "CREATE TABLE visual_assets (domain TEXT, entity_id TEXT, kind TEXT, "
        "PRIMARY KEY (domain, entity_id, kind))"
    )
    conn.executemany("INSERT INTO items VALUES (?, ?, ?)", rows)
    conn.executemany(
        "INSERT INTO visual_assets VALUES ('item', ?, 'icon')", [(p,) for p in pictures]
    )
    conn.commit()
    conn.close()
    return path


OLD = [("a", "Axe", "Hand"), ("b", "Bow", "Range"), ("c", "Cap", "Head")]


def test_an_unchanged_database_has_no_warnings(tmp_path: Path) -> None:
    old = _database(tmp_path / "old.db", OLD, ["a"])
    assert compare(old, old) == []


def test_a_renamed_item_is_a_change_and_no_warning(tmp_path: Path, capsys) -> None:
    old = _database(tmp_path / "old.db", OLD, ["a"])
    new = _database(tmp_path / "new.db", [("a", "Great Axe", "Hand"), *OLD[1:]], ["a"])
    assert compare(old, new) == []
    compare(old, new, "items")
    assert "name: Axe -> Great Axe" in capsys.readouterr().out


def test_signs_of_a_broken_export_are_warnings(tmp_path: Path) -> None:
    old = _database(tmp_path / "old.db", OLD, ["a", "b"])
    gone = _database(tmp_path / "gone.db", OLD[:2], ["a"])
    assert compare(old, gone) == ["items: gone Cap", "item: pictures gone for b"]
    empty = _database(
        tmp_path / "empty.db", [(i, n, "") for i, n, _ in OLD], ["a", "b"]
    )
    assert compare(old, empty) == ["items.slot: 0 rows have a value, before 3"]
    same = _database(
        tmp_path / "same.db", [(i, n, "Hand") for i, n, _ in OLD], ["a", "b"]
    )
    assert compare(old, same) == [
        "items.slot: one value everywhere, before 3 different ones"
    ]


def test_a_flag_that_became_the_same_everywhere_is_a_warning(tmp_path: Path) -> None:
    old = _database(
        tmp_path / "old.db", [("a", "Axe", "1"), ("b", "Bow", "0")], ["a", "b"]
    )
    new = _database(
        tmp_path / "new.db", [("a", "Axe", "1"), ("b", "Bow", "1")], ["a", "b"]
    )
    assert compare(old, new) == [
        "items.slot: one value everywhere, before 2 different ones"
    ]


def test_an_acceptance_holds_only_for_the_same_warnings(
    tmp_path: Path, monkeypatch
) -> None:
    data = tmp_path / "website" / "data"
    data.mkdir(parents=True)
    config = {
        "paths": {"website_dir": "website"},
        "build_pipeline": {"db_name": "new.db"},
    }
    monkeypatch.setattr(changes, "get_repo_root", lambda: tmp_path)
    _database(data / "published.db", OLD, ["a", "b"])
    _database(data / "new.db", OLD[:2], ["a", "b"])

    assert changes.run(config, None, check=True) == 1
    assert changes.run(config, None, accept=True) == 0
    assert changes.run(config, None, check=True) == 0

    (data / "new.db").unlink()
    _database(data / "new.db", OLD[:2], ["a"])
    assert changes.run(config, None, check=True) == 1


def test_lost_rows_without_a_name_are_a_warning(tmp_path: Path) -> None:
    def sources(name: str, count: int) -> Path:
        path = tmp_path / name
        with sqlite3.connect(path) as conn:
            conn.execute(
                "CREATE TABLE sources (item TEXT, npc TEXT, PRIMARY KEY (item, npc))"
            )
            conn.executemany(
                "INSERT INTO sources VALUES ('a', ?)", [(str(i),) for i in range(count)]
            )
        conn.close()
        return path

    old = sources("old.db", 5)
    assert compare(old, sources("fewer.db", 4)) == ["sources: 4 rows, before 5"]
    assert compare(old, sources("more.db", 6)) == []
