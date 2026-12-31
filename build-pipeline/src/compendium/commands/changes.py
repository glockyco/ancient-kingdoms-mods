"""Changes command - compares the built database with the last published one."""

import hashlib
import sqlite3
from collections import defaultdict
from contextlib import closing
from pathlib import Path

from rich.console import Console
from rich.markup import escape
from rich.table import Table

from compendium.config import get_repo_root
from compendium.provenance import TABLE as BUILD_INFO

# The website's deploy copies the database here once the site is live.
PUBLISHED_DB = "published.db"
# The digest of the warnings that someone explained.
ACCEPTED = "accepted-changes.txt"

console = Console()


def _columns(conn: sqlite3.Connection, schema: str, table: str) -> dict[str, int]:
    """Maps each column to its place in the primary key, 0 for the others."""
    return {
        row[1]: row[5] for row in conn.execute(f'PRAGMA {schema}.table_info("{table}")')
    }


def _tables(conn: sqlite3.Connection, schema: str) -> set[str]:
    return {
        row[0]
        for row in conn.execute(
            f"SELECT name FROM {schema}.sqlite_master "
            "WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        )
        # Differs with every build and says nothing about the content.
        if row[0] != BUILD_INFO
    }


class Comparison:
    """The new database as `main` and the published one as `old`."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn
        self.shared: dict[str, tuple[list[str], list[str]]] = {}
        for table in sorted(_tables(conn, "main") & _tables(conn, "old")):
            new, old = _columns(conn, "main", table), _columns(conn, "old", table)
            key = [column for column, place in new.items() if place]
            if key and set(key) <= set(old):
                values = [c for c in new if c in old and c not in key]
                self.shared[table] = (key, values)

    def _match(self, table: str) -> str:
        return " AND ".join(f'o."{c}" IS n."{c}"' for c in self.shared[table][0])

    def missing(self, table: str, source: str, other: str) -> list[sqlite3.Row]:
        """The rows of one database whose key the other one does not have."""
        a, b = ("n", "o") if source == "main" else ("o", "n")
        return self.conn.execute(
            f'SELECT {a}.* FROM {source}."{table}" {a} WHERE NOT EXISTS '
            f'(SELECT 1 FROM {other}."{table}" {b} WHERE {self._match(table)})'
        ).fetchall()

    def changed(self, table: str) -> list[tuple[str, list[tuple[str, object, object]]]]:
        """Each row that both have with different values, and those values."""
        key, values = self.shared[table]
        if not values:
            return []
        name = "name" if "name" in values else key[0]
        pairs = ", ".join(f'o."{c}", n."{c}"' for c in values)
        differs = " OR ".join(f'o."{c}" IS NOT n."{c}"' for c in values)
        rows = self.conn.execute(
            f'SELECT n."{name}", {pairs} FROM main."{table}" n '
            f'JOIN old."{table}" o ON {self._match(table)} WHERE {differs}'
        )
        return [
            (
                str(row[0]),
                [
                    (c, row[1 + 2 * i], row[2 + 2 * i])
                    for i, c in enumerate(values)
                    if row[1 + 2 * i] != row[2 + 2 * i]
                ],
            )
            for row in rows
        ]

    def _spread(self, schema: str, table: str, column: str) -> tuple[int, int]:
        """How many rows have a value in a column, and how many different ones."""
        row = self.conn.execute(
            f'SELECT COUNT(NULLIF("{column}", \'\')), COUNT(DISTINCT "{column}") '
            f'FROM {schema}."{table}"'
        ).fetchone()
        return row[0], row[1]

    def _rows(self, schema: str, table: str) -> int:
        query = f'SELECT COUNT(*) FROM {schema}."{table}"'
        return self.conn.execute(query).fetchone()[0]

    def warnings(self) -> list[str]:
        """Changes that a broken export or loader causes more often than a patch does."""
        found: list[str] = []
        for schema, other, word in (("old", "main", "gone"), ("main", "old", "new")):
            for table in sorted(_tables(self.conn, schema) - _tables(self.conn, other)):
                found.append(f"{table}: the whole table is {word}")
        for table, (_, values) in self.shared.items():
            gone = self.missing(table, "old", "main")
            if table == "visual_assets":
                pictures = defaultdict(list)
                for row in gone:
                    pictures[row["domain"]].append(row["entity_id"])
                for domain, ids in pictures.items():
                    found.append(f"{domain}: pictures gone for {_some(ids)}")
            elif gone and _has_name(gone[0]):
                found.append(f"{table}: gone {_some([row['name'] for row in gone])}")
            elif gone:
                rows, old_rows = self._rows("main", table), self._rows("old", table)
                if rows < old_rows:
                    found.append(f"{table}: {rows} rows, before {old_rows}")
            for column in values:
                old_filled, old_distinct = self._spread("old", table, column)
                filled, distinct = self._spread("main", table, column)
                if filled * 2 < old_filled:
                    found.append(
                        f"{table}.{column}: {filled} rows have a value, before {old_filled}"
                    )
                elif distinct == 1 and old_distinct > 1:
                    found.append(
                        f"{table}.{column}: one value everywhere, before {old_distinct} different ones"
                    )
        return found


def _has_name(row: sqlite3.Row) -> bool:
    # `in` on a row looks through its values, not its columns.
    return "name" in row.keys()  # noqa: SIM118


def _some(names: list[str]) -> str:
    shown = ", ".join(map(str, names[:8]))
    return f"{shown} and {len(names) - 8} more" if len(names) > 8 else shown


def _short(value: object) -> str:
    text = " ".join(str(value).split())
    return text if len(text) <= 80 else text[:77] + "..."


def compare(old_db: Path, new_db: Path, table: str | None = None) -> list[str]:
    """Prints what changed, and returns the warnings it printed first."""
    with closing(sqlite3.connect(new_db)) as conn:
        conn.row_factory = sqlite3.Row
        conn.execute("ATTACH DATABASE ? AS old", (str(old_db),))
        comparison = Comparison(conn)
        if table:
            for word, source, other in (
                ("New", "main", "old"),
                ("Gone", "old", "main"),
            ):
                for row in comparison.missing(table, source, other):
                    name = row["name"] if _has_name(row) else tuple(row)
                    console.print(f"[bold]{word}[/bold] {escape(_short(name))}")
            for name, values in comparison.changed(table):
                console.print(f"[bold]{escape(name)}[/bold]")
                for column, before, after in values:
                    console.print(
                        escape(f"  {column}: {_short(before)} -> {_short(after)}")
                    )
            return []

        warnings = comparison.warnings()
        console.print("[bold]Check these first[/bold]" if warnings else "No warnings")
        for warning in warnings:
            console.print(escape(f"  {warning}"))
        overview = Table("Table", "New", "Gone", "Changed")
        for name in comparison.shared:
            counts = (
                len(comparison.missing(name, "main", "old")),
                len(comparison.missing(name, "old", "main")),
                len(comparison.changed(name)),
            )
            if any(counts):
                overview.add_row(name, *map(str, counts))
        console.print(overview if overview.row_count else "No row changed")
        return warnings


def _digest(warnings: list[str]) -> str:
    return hashlib.sha256("\n".join(warnings).encode()).hexdigest()


def run(
    config: dict, table: str | None, *, check: bool = False, accept: bool = False
) -> int:
    """Compare the databases. `check` fails on warnings that nobody accepted yet.

    An acceptance holds for exactly these warnings, so a later build with other ones asks again.
    """
    data = get_repo_root() / config["paths"]["website_dir"] / "data"
    new_db, old_db = data / config["build_pipeline"]["db_name"], data / PUBLISHED_DB
    accepted = data / ACCEPTED
    for path in (new_db, old_db):
        if not path.exists():
            console.print(f"[red]Error:[/red] {path} does not exist")
            return 1
    warnings = compare(old_db, new_db, table)
    if accept:
        accepted.write_text(_digest(warnings), encoding="utf-8")
        console.print("[green]OK[/green] These warnings are accepted")
    elif check and warnings:
        if accepted.is_file() and accepted.read_text("utf-8") == _digest(warnings):
            console.print("[green]OK[/green] Someone explained these warnings before")
            return 0
        console.print(
            "[red]Explain each warning, then run `compendium changes --accept`.[/red]"
        )
        return 1
    return 0
