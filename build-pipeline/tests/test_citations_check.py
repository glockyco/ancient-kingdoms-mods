import tempfile
import unittest
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from rich.console import Console

from compendium.citations import Snapshot, digest
from compendium.citations.lockfile import Lockfile
from compendium.commands import citations as citations_cmd
from compendium.commands.citations import (
    _check,
    _review,
    _sync,
    _tool_mismatch,
)


class ReportTests(unittest.TestCase):
    CITING_FILES = ("website/src/lib/first.ts", "website/src/lib/second.ts")

    def build(self, root: Path) -> None:
        scripts = root / "server-scripts"
        scripts.mkdir()
        (scripts / "Player.cs").write_text(
            "public class Player\n{\n\tpublic int level = 60;\n}\n", encoding="utf-8"
        )
        for number, name in enumerate(self.CITING_FILES):
            source = root / name
            source.parent.mkdir(parents=True, exist_ok=True)
            source.write_text(
                "\n" * number + "// Source: server-scripts/Player.cs:level — cap\n",
                encoding="utf-8",
            )
        Lockfile(
            targets={"Player.cs:level": digest(["\tpublic int level = 50;"])}
        ).save(root / "citations.lock.json")

    def test_check_prints_every_place_that_cites_a_changed_rule(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.build(root)
            stream = StringIO()
            with (
                patch.object(
                    citations_cmd,
                    "iter_citation_files",
                    return_value=[Path(name) for name in self.CITING_FILES],
                ),
                patch.object(citations_cmd, "console", Console(file=stream, width=200)),
            ):
                code = _check(root)
            output = stream.getvalue()

        self.assertEqual(code, 1)
        self.assertIn("website/src/lib/first.ts:1", output)
        self.assertIn("website/src/lib/second.ts:2", output)


class ModSourceTests(unittest.TestCase):
    def check(self, comment: str, path: str = "mods/Example/Feature.cs") -> str:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "server-scripts").mkdir()
            (root / "server-scripts" / "Player.cs").write_text(
                "public class Player\n{\n\tpublic int level = 60;\n}\n",
                encoding="utf-8",
            )
            source = root / path
            source.parent.mkdir(parents=True)
            source.write_text(f"int x;\n// {comment}\n", encoding="utf-8")
            Lockfile(
                targets={"Player.cs:level": digest(["\tpublic int level = 60;"])}
            ).save(root / "citations.lock.json")
            output = StringIO()
            with (
                patch.object(
                    citations_cmd, "iter_citation_files", return_value=[Path(path)]
                ),
                patch.object(citations_cmd, "console", Console(file=output, width=200)),
            ):
                code = _check(root)
        self.assertEqual(
            code, 0 if "All citations verified" in output.getvalue() else 1
        )
        return output.getvalue()

    def test_a_mod_source_that_the_check_cannot_read_fails(self):
        for comment, status in (
            ("Source: Player.cs:level sets the cap.", "no-prefix"),
            ("Source: website/src/lib/caps.ts:level.", "website"),
            ("Source: server-scripts/Player.cs:level, website/src/a.ts", "website"),
        ):
            with self.subTest(comment=comment):
                output = self.check(comment)
                self.assertIn(status, output)
                self.assertIn("mods/Example/Feature.cs:2", output)

    def test_other_sources_pass(self):
        for comment, path in (
            ("Source: server-scripts/Player.cs:level", "mods/Example/Feature.cs"),
            ("Source: Tuning.cs holds the default.", "mods/Example/Feature.cs"),
            ("Source: website/data/compendium.db", "website/src/lib/example.ts"),
        ):
            with self.subTest(comment=comment):
                self.assertIn("All citations verified", self.check(comment, path))


class ReviewTests(unittest.TestCase):
    CITING_FILES = ("website/src/lib/first.ts", "website/src/lib/second.ts")

    def snapshot(self, root: Path, name: str, build: str, cap: int) -> Path:
        entry = root / ".decompiled" / name
        entry.mkdir(parents=True)
        (entry / "SNAPSHOT.toml").write_text(
            f'game_version = "1.{cap}"\nsteam_build_id = "{build}"\n', encoding="utf-8"
        )
        (entry / "Player.cs").write_text(
            "public class Player\n{\n"
            f"\tpublic int level = {cap};\n\n\tpublic int slots = 24;\n}}\n",
            encoding="utf-8",
        )
        return entry

    def review(self, root: Path, old_build: str | None = None) -> tuple[int, str]:
        new = self.snapshot(root, "steam-200-b", "200", 60)
        (root / "server-scripts").symlink_to(new)
        for name in self.CITING_FILES:
            source = root / name
            source.parent.mkdir(parents=True, exist_ok=True)
            source.write_text(
                f"// Source: server-scripts/Player.cs:level — cap in {source.stem}\n"
                "// Source: server-scripts/Player.cs:slots — bag size\n",
                encoding="utf-8",
            )
        Lockfile(steam_build_id="100").save(root / "citations.lock.json")
        output = StringIO()
        with (
            patch.object(
                citations_cmd,
                "iter_citation_files",
                return_value=[Path(name) for name in self.CITING_FILES],
            ),
            patch.object(citations_cmd, "console", Console(file=output, width=200)),
        ):
            code = _review(root, old_build)
        return code, output.getvalue()

    def test_a_changed_member_shows_one_diff_and_every_claim(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.snapshot(root, "steam-100-a", "100", 50)
            code, output = self.review(root)

        self.assertEqual(code, 0)
        self.assertEqual(output.count("-\tpublic int level = 50;".expandtabs()), 1)
        self.assertEqual(output.count("+\tpublic int level = 60;".expandtabs()), 1)
        self.assertIn("website/src/lib/first.ts:1 cap in first", output)
        self.assertIn("website/src/lib/second.ts:1 cap in second", output)
        self.assertNotIn("bag size", output)

    def test_a_missing_old_decompile_is_named(self):
        with tempfile.TemporaryDirectory() as directory:
            code, output = self.review(Path(directory))

        self.assertEqual(code, 1)
        self.assertIn("no decompile of Steam build 100", output)


class ToolMismatchTests(unittest.TestCase):
    def make_snapshot(self, directory: str, version: str | None) -> Snapshot:
        root = Path(directory) / "server-scripts"
        root.mkdir()
        if version is not None:
            (root / "SNAPSHOT.toml").write_text(
                f'ilspycmd_version = "{version}"\n', encoding="utf-8"
            )
        return Snapshot(root)

    def test_matching_versions_pass(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.make_snapshot(directory, "10.1.1.8388")
            lock = Lockfile(ilspycmd_version="10.1.1.8388")
            self.assertIsNone(_tool_mismatch(snapshot, lock))

    def test_differing_versions_are_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.make_snapshot(directory, "9.1.0.7988")
            lock = Lockfile(ilspycmd_version="10.1.1.8388")
            message = _tool_mismatch(snapshot, lock)
            self.assertIsNotNone(message)
            assert message is not None
            self.assertIn("9.1.0.7988", message)
            self.assertIn("10.1.1.8388", message)

    def test_unknown_snapshot_version_does_not_trip_the_guard(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.make_snapshot(directory, None)
            lock = Lockfile(ilspycmd_version="10.1.1.8388")
            self.assertIsNone(_tool_mismatch(snapshot, lock))


class SyncTests(unittest.TestCase):
    CITED_FILE = Path("website/src/lib/example.ts")
    SNAPSHOT = 'game_version = "1.2.3"\nsteam_build_id = "27311325"\n'

    def sync(
        self, root: Path, locator: str, metadata: str = SNAPSHOT
    ) -> tuple[int, str, Path]:
        scripts = root / "server-scripts"
        scripts.mkdir()
        (scripts / "SNAPSHOT.toml").write_text(metadata, encoding="utf-8")
        (scripts / "Player.cs").write_text(
            "public class Player\n{\n\tpublic int level = 60;\n}\n", encoding="utf-8"
        )
        source = root / self.CITED_FILE
        source.parent.mkdir(parents=True)
        source.write_text(
            f"// Source: server-scripts/Player.cs{locator} — level cap\n",
            encoding="utf-8",
        )
        lock_path = root / "citations.lock.json"
        Lockfile(steam_build_id="27000000").save(lock_path)
        output = StringIO()
        with (
            patch.object(
                citations_cmd, "iter_citation_files", return_value=[self.CITED_FILE]
            ),
            patch.object(citations_cmd, "console", Console(file=output, width=200)),
        ):
            return _sync(root), output.getvalue(), lock_path

    def test_sync_records_the_member_and_the_build(self):
        with tempfile.TemporaryDirectory() as directory:
            code, _, lock_path = self.sync(Path(directory), ":level")
            lock = Lockfile.load(lock_path)

        self.assertEqual(code, 0)
        self.assertEqual(
            lock.targets, {"Player.cs:level": digest(["\tpublic int level = 60;"])}
        )
        self.assertEqual(lock.game_version, "1.2.3")
        self.assertEqual(lock.steam_build_id, "27311325")

    def test_sync_refuses_a_citation_without_a_member(self):
        # A line number names code that the next game update moves.
        for locator, status in (
            (":3", "line-number"),
            (":NoSuchMember", "unresolved"),
            ("", "file-only"),
        ):
            with (
                self.subTest(locator=locator),
                tempfile.TemporaryDirectory() as directory,
            ):
                code, output, lock_path = self.sync(Path(directory), locator)

                self.assertEqual(code, 1)
                self.assertIn(status, output)
                self.assertIn("website/src/lib/example.ts:1", output)
                self.assertEqual(Lockfile.load(lock_path).steam_build_id, "27000000")

    def test_sync_refuses_a_snapshot_without_a_game_version(self):
        with tempfile.TemporaryDirectory() as directory:
            code, output, lock_path = self.sync(
                Path(directory), ":level", 'steam_build_id = "27311325"\n'
            )

            self.assertEqual(code, 1)
            self.assertIn("names no game_version", output)
            self.assertEqual(Lockfile.load(lock_path).steam_build_id, "27000000")


if __name__ == "__main__":
    unittest.main()
