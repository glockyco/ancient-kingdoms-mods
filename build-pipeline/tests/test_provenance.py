import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from compendium.provenance import (
    StaleDatabase,
    inputs_digest,
    record,
    require_current,
)


class ProvenanceTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.db_path = self.root / "compendium.db"
        self.curated = self.root / "build-pipeline" / "curated"
        self.curated.mkdir(parents=True)
        (self.root / "redactions.toml").write_text("ids = []", encoding="utf-8")

    def _digest(self):
        return inputs_digest(self.root, self.curated)

    def _build(self, session_id="new"):
        with closing(sqlite3.connect(self.db_path)) as conn, conn:
            record(conn, session_id, self._digest())

    def test_a_database_of_the_active_export_and_inputs_is_current(self):
        self._build()
        require_current(self.db_path, "new", self._digest())

    def test_a_database_of_another_export_is_stale(self):
        self._build("old")
        with self.assertRaisesRegex(StaleDatabase, "export old, but new"):
            require_current(self.db_path, "new", self._digest())

    def test_a_changed_redaction_rule_makes_the_database_stale(self):
        self._build()
        (self.root / "redactions.toml").write_text('ids = ["x"]', encoding="utf-8")
        with self.assertRaisesRegex(StaleDatabase, "last changed"):
            require_current(self.db_path, "new", self._digest())

    def test_a_new_curated_file_makes_the_database_stale(self):
        self._build()
        (self.curated / "extra.json").write_text("{}", encoding="utf-8")
        with self.assertRaisesRegex(StaleDatabase, "last changed"):
            require_current(self.db_path, "new", self._digest())

    def test_a_database_without_the_record_is_stale(self):
        with closing(sqlite3.connect(self.db_path)) as conn, conn:
            conn.execute("CREATE TABLE items (id TEXT)")
        with self.assertRaisesRegex(StaleDatabase, "does not say"):
            require_current(self.db_path, "new", self._digest())

    def test_a_missing_database_is_stale(self):
        with self.assertRaisesRegex(StaleDatabase, "does not exist"):
            require_current(self.db_path, "new", self._digest())


if __name__ == "__main__":
    unittest.main()
