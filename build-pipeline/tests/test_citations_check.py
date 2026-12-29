import tempfile
import unittest
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from rich.console import Console

from compendium.citations import LockEntry, Reference, Snapshot, digest
from compendium.citations.lockfile import Lockfile
from compendium.commands import citations as citations_cmd
from compendium.commands.citations import (
    FAILING_STATUSES,
    Target,
    _check,
    _classify,
    _compare,
    _fix,
    _review,
    _shift,
    _sync,
    _tool_mismatch,
    _unsafe_to_anchor,
)


def make_target(rel: str, locator: str) -> Target:
    reference = Reference(rel, locator, "website/src/example.ts", 1, 3)
    return Target(
        key=f"{rel}:{locator}",
        rel=rel,
        locator=locator,
        references=[reference],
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
            targets={
                "Player.cs:level": LockEntry(digest(["\tpublic int level = 50;"]), 1)
            }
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


class ShiftTests(unittest.TestCase):
    def test_shift_preserves_span(self):
        self.assertEqual(_shift("298", 343), "343")
        self.assertEqual(_shift("162-171", 200), "200-209")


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


class CompareTests(unittest.TestCase):
    def build(self, directory: str, body: str) -> Snapshot:
        root = Path(directory) / "server-scripts"
        root.mkdir()
        (root / "Player.cs").write_text(body, encoding="utf-8")
        return Snapshot(root)

    def test_unchanged_region_is_ok(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["beta"])
            target.span = 1
            _compare(snapshot, target, LockEntry(digest(["beta"]), 1, None))
            self.assertEqual(target.status, "ok")

    def test_shifted_region_is_moved_with_a_new_locator(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "inserted\nalpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["alpha"])
            target.span = 1
            _compare(snapshot, target, LockEntry(digest(["beta"]), 1, None))
            self.assertEqual(target.status, "moved")
            self.assertEqual(target.moved_to, "3")

    def test_a_stale_line_is_moved_even_if_it_looks_blank_or_unsupported(self):
        for status in ("suspect", "unsupported"):
            with (
                self.subTest(status=status),
                tempfile.TemporaryDirectory() as directory,
            ):
                snapshot = self.build(directory, "inserted\n}\nbeta\ngamma\n")
                target = make_target("Player.cs", "2")
                target.status = status
                target.sha256 = snapshot.digest(["}"])
                target.span = 1
                entry = LockEntry(digest(["beta"]), 1, None)
                _compare(snapshot, target, entry)
                self.assertEqual(target.status, "moved")
                self.assertEqual(target.moved_to, "3")
                target.status = status
                unsafe = _unsafe_to_anchor(
                    snapshot, [target], Lockfile(targets={target.key: entry})
                )
                self.assertEqual([found.status for found in unsafe], ["moved"])

    def test_rewritten_region_is_changed(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nrewritten\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["rewritten"])
            target.span = 1
            _compare(snapshot, target, LockEntry(digest(["beta"]), 1, None))
            self.assertEqual(target.status, "changed")

    def test_rewritten_member_is_changed(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(
                directory, "public class Player\n{\n\tpublic int level = 60;\n}\n"
            )
            target = make_target("Player.cs", "level")
            _classify(snapshot, target)
            before = LockEntry(digest(["\tpublic int level = 50;"]), 1, None)
            _compare(snapshot, target, before)
            self.assertEqual(target.status, "changed")

    def test_comment_that_names_only_a_file_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "public class Player\n{\n}\n")
            target = make_target("Player.cs", "level")
            target.locator = None
            _classify(snapshot, target)
            _compare(snapshot, target, LockEntry())
            self.assertIn(target.status, FAILING_STATUSES)

    def test_repeated_region_is_ambiguous_and_never_guessed(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nchanged\nbeta\nbeta\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["changed"])
            target.span = 1
            _compare(snapshot, target, LockEntry(digest(["beta"]), 1, None))
            self.assertEqual(target.status, "ambiguous")
            self.assertIsNone(target.moved_to)

    def test_missing_lockfile_entry_is_changed(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\n")
            target = make_target("Player.cs", "2")
            _compare(snapshot, target, None)
            self.assertEqual(target.status, "changed")

    def test_an_unsupported_claim_outranks_a_missing_lockfile_entry(self):
        # `sync` refuses an unsupported claim, so `check` must name the claim
        # problem rather than ask for a sync that cannot succeed.
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\n")
            target = make_target("Player.cs", "2")
            target.status = "unsupported"
            target.detail = "claim names code absent from the cited region"
            _compare(snapshot, target, None)
            self.assertEqual(target.status, "unsupported")

    def test_recorded_suspect_note_survives(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\n")
            target = make_target("Player.cs", "2")
            _compare(snapshot, target, LockEntry(None, 0, "cited line is a brace"))
            self.assertEqual(target.status, "suspect")
            self.assertEqual(target.suspect, "cited line is a brace")


class UnsafeToAnchorTests(unittest.TestCase):
    """An anchor the tool knows is wrong must not be recorded.

    A later check compares content only, so a wrong anchor reads as verified
    from then on and nothing can detect it.
    """

    def build(self, directory: str, body: str) -> Snapshot:
        root = Path(directory) / "server-scripts"
        root.mkdir()
        (root / "Player.cs").write_text(body, encoding="utf-8")
        return Snapshot(root)

    def test_a_moved_target_is_reported_as_pending(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "inserted\nalpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["alpha"])
            target.span = 1
            lock = Lockfile(targets={target.key: LockEntry(digest(["beta"]), 1, None)})

            pending = _unsafe_to_anchor(snapshot, [target], lock)

            self.assertEqual([entry.moved_to for entry in pending], ["3"])

    def test_an_unchanged_target_is_not_pending(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["beta"])
            target.span = 1
            lock = Lockfile(targets={target.key: LockEntry(digest(["beta"]), 1, None)})

            self.assertEqual(_unsafe_to_anchor(snapshot, [target], lock), [])

    def test_an_unsupported_claim_is_unsafe(self):
        # The claim names code the cited region does not contain, so anchoring
        # would record the contradiction as verified.
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["beta"])
            target.span = 1
            target.status = "unsupported"
            lock = Lockfile(targets={target.key: LockEntry(digest(["beta"]), 1, None)})

            unsafe = _unsafe_to_anchor(snapshot, [target], lock)

            self.assertEqual([entry.status for entry in unsafe], ["unsupported"])

    def test_an_unsupported_claim_is_unsafe_when_the_ledger_lacks_the_key(self):
        # The live case: an edited locator produces a key the ledger does not
        # list. A comparison would report that as changed and lose the claim
        # finding, so the claim status must be read before comparing.
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["beta"])
            target.span = 1
            target.status = "unsupported"

            unsafe = _unsafe_to_anchor(snapshot, [target], Lockfile(targets={}))

            self.assertEqual([entry.status for entry in unsafe], ["unsupported"])

    def test_a_reviewed_change_is_not_unsafe(self):
        # Content differs and is nowhere else. The new content may still carry
        # the claim, so accepting it after review is what this command is for.
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "alpha\nrewritten\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["rewritten"])
            target.span = 1
            lock = Lockfile(targets={target.key: LockEntry(digest(["beta"]), 1, None)})

            self.assertEqual(_unsafe_to_anchor(snapshot, [target], lock), [])

    def test_the_caller_targets_keep_their_loaded_status(self):
        # A sync that proceeds reports what it anchored. Comparing in place would
        # make it report what it found instead.
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.build(directory, "inserted\nalpha\nbeta\ngamma\n")
            target = make_target("Player.cs", "2")
            target.sha256 = snapshot.digest(["alpha"])
            target.span = 1
            lock = Lockfile(targets={target.key: LockEntry(digest(["beta"]), 1, None)})

            _unsafe_to_anchor(snapshot, [target], lock)

            self.assertEqual(target.status, "ok")
            self.assertIsNone(target.moved_to)


class SyncGuardTests(unittest.TestCase):
    """`sync` refuses a tree with a pending relocation and leaves the ledger."""

    CITED_FILE = Path("website/src/lib/example.ts")

    def build(
        self, root: Path, body: str, locator: str, claim: str = "beta is the anchor"
    ) -> None:
        scripts = root / "server-scripts"
        scripts.mkdir()
        (scripts / "SNAPSHOT.toml").write_text(
            'game_version = "1.2.3"\n'
            'ilspycmd_version = "10.1.1.8388"\n'
            'steam_build_id = "27311325"\n',
            encoding="utf-8",
        )
        (scripts / "Player.cs").write_text(body, encoding="utf-8")
        source = root / self.CITED_FILE
        source.parent.mkdir(parents=True)
        source.write_text(
            f"// Source: server-scripts/Player.cs:{locator} — {claim}\n",
            encoding="utf-8",
        )

    def anchor(self, root: Path, locator: str) -> None:
        Lockfile(
            game_version="1.2.3",
            ilspycmd_version="10.1.1.8388",
            steam_build_id="27000000",
            targets={f"Player.cs:{locator}": LockEntry(digest(["beta"]), 1, None)},
        ).save(root / "citations.lock.json")

    def test_sync_refuses_and_leaves_the_ledger_unchanged(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            # The cited line still says 2, but "beta" now sits on line 3.
            self.build(root, "inserted\nalpha\nbeta\ngamma\n", "2")
            self.anchor(root, "2")
            lock_path = root / "citations.lock.json"
            before = lock_path.read_bytes()

            with patch(
                "compendium.commands.citations.iter_citation_files",
                return_value=[self.CITED_FILE],
            ):
                code = _sync(root)

            self.assertEqual(code, 1)
            self.assertEqual(lock_path.read_bytes(), before)

    def test_sync_refuses_a_claim_naming_code_the_region_lacks(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            # The locator names its own content, so nothing has moved, but the
            # claim names a member the region does not contain.
            self.build(
                root,
                "alpha\nbeta\ngamma\n",
                "2",
                claim="GetSuccessProbCooking() produces this value",
            )
            self.anchor(root, "2")
            lock_path = root / "citations.lock.json"
            before = lock_path.read_bytes()

            with patch(
                "compendium.commands.citations.iter_citation_files",
                return_value=[self.CITED_FILE],
            ):
                code = _sync(root)

            self.assertEqual(code, 1)
            self.assertEqual(lock_path.read_bytes(), before)

    def test_sync_refuses_a_snapshot_without_a_game_version(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.build(root, "alpha\nbeta\ngamma\n", "2")
            self.anchor(root, "2")
            (root / "server-scripts" / "SNAPSHOT.toml").write_text(
                'steam_build_id = "27311325"\n', encoding="utf-8"
            )
            lock_path = root / "citations.lock.json"
            before = lock_path.read_bytes()

            with patch.object(
                citations_cmd, "iter_citation_files", return_value=[self.CITED_FILE]
            ):
                code = _sync(root)

            self.assertEqual(code, 1)
            self.assertEqual(lock_path.read_bytes(), before)

    def test_sync_writes_once_the_locator_names_its_code(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.build(root, "inserted\nalpha\nbeta\ngamma\n", "3")
            self.anchor(root, "2")
            lock_path = root / "citations.lock.json"

            with patch(
                "compendium.commands.citations.iter_citation_files",
                return_value=[self.CITED_FILE],
            ):
                code = _sync(root)

            self.assertEqual(code, 0)
            lock = Lockfile.load(lock_path)
            self.assertIn("Player.cs:3", lock.targets)
            self.assertEqual(lock.steam_build_id, "27311325")


class FixTests(unittest.TestCase):
    """`fix` relocates moved citations and carries their anchors with them."""

    CITED_FILE = Path("website/src/lib/example.ts")

    def test_a_target_moving_onto_a_vacated_position_keeps_both_anchors(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            scripts = root / "server-scripts"
            scripts.mkdir()
            (scripts / "SNAPSHOT.toml").write_text(
                'game_version = "1.2.3"\n'
                'ilspycmd_version = "10.1.1.8388"\n'
                'steam_build_id = "27311325"\n',
                encoding="utf-8",
            )
            # alpha moved from line 1 to 2, onto the line beta left for line 3.
            (scripts / "Player.cs").write_text(
                "inserted\nalpha\nbeta\ngamma\n", encoding="utf-8"
            )
            source = root / self.CITED_FILE
            source.parent.mkdir(parents=True)
            source.write_text(
                "// Source: server-scripts/Player.cs:1 — alpha holds it\n"
                "// Source: server-scripts/Player.cs:2 — beta holds it\n",
                encoding="utf-8",
            )
            lock_path = root / "citations.lock.json"
            Lockfile(
                game_version="1.2.3",
                ilspycmd_version="10.1.1.8388",
                steam_build_id="27000000",
                targets={
                    "Player.cs:1": LockEntry(digest(["alpha"]), 1, None),
                    "Player.cs:2": LockEntry(digest(["beta"]), 1, None),
                },
            ).save(lock_path)

            with patch(
                "compendium.commands.citations.iter_citation_files",
                return_value=[self.CITED_FILE],
            ):
                code = _fix(root)

            self.assertEqual(code, 0)
            lock = Lockfile.load(lock_path)
            self.assertEqual(lock.steam_build_id, "27000000")
            targets = lock.targets
            self.assertEqual(set(targets), {"Player.cs:2", "Player.cs:3"})
            self.assertEqual(targets["Player.cs:2"].sha256, digest(["alpha"]))
            self.assertEqual(targets["Player.cs:3"].sha256, digest(["beta"]))
            self.assertEqual(
                source.read_text(encoding="utf-8"),
                "// Source: server-scripts/Player.cs:2 — alpha holds it\n"
                "// Source: server-scripts/Player.cs:3 — beta holds it\n",
            )


if __name__ == "__main__":
    unittest.main()
