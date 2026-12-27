"""Monster denormalizations."""

import sqlite3

from compendium.denormalizers.monsters import levels


def run_levels(conn: sqlite3.Connection) -> None:
    """Fill monster_summons and the level range of each monster.

    Args:
        conn: Database connection with the redactions applied
    """
    levels.run(conn)
