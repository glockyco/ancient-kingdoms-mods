import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import typer.main
from session_fixtures import write_session

from compendium.citations.parser import iter_citation_files
from compendium.cli import app
from compendium.commands import redactions as redactions_cmd
from compendium.redactions.ledger import LEDGER_NAME, Ledger


class CitationsCliTests(unittest.TestCase):
    """Assert the citations command tree, not its rendered output.

    Typer renders help and usage errors through Rich: colorised, wrapped to the
    terminal width and passed through gettext. None of that is a contract, so
    substring assertions against it break for reasons unrelated to the CLI -
    colour turned on by GITHUB_ACTIONS interleaving escapes inside an option
    name, a narrow TERMINAL_WIDTH splitting one across lines, or a translated
    message. Asserting on rendered text also forces a real invocation, which
    runs the root callback and loads the gitignored config.toml, making the
    tests depend on local-only state.

    The declared command tree is the actual contract and is free of all of that.
    """

    def citations(self):
        return typer.main.get_command(app).commands["citations"]

    def test_citations_is_registered_on_the_root_command(self):
        self.assertIn("citations", typer.main.get_command(app).commands)

    def test_every_action_is_registered(self):
        self.assertLessEqual(
            {"check", "sync", "fix", "suggest"},
            set(self.citations().commands),
        )

    def test_sync_requires_game_version(self):
        params = self.citations().commands["sync"].params
        option = next(param for param in params if "--game-version" in param.opts)

        self.assertTrue(option.required)

    def test_gate_actions_are_runnable_without_arguments(self):
        # lefthook and `pnpm check:citations` invoke these bare, so a required
        # option added here would break the pre-commit gate rather than a test.
        for name in ("check", "fix", "suggest"):
            with self.subTest(action=name):
                required = [
                    param
                    for param in self.citations().commands[name].params
                    if param.required
                ]
                self.assertEqual(required, [])


class RedactionsCliTests(unittest.TestCase):
    """The ledger states which export its decisions were taken against."""

    def redactions(self):
        return typer.main.get_command(app).commands["redactions"]

    def test_sync_stamps_the_version_of_the_active_export(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            write_session(root / "exported-data")
            Ledger(game_version="0.0.1").write(root / LEDGER_NAME)
            config = {"paths": {"export_dir": "exported-data"}}
            with (
                patch.object(redactions_cmd, "get_repo_root", return_value=root),
                patch.object(
                    redactions_cmd, "_removals", return_value=([], {}, {}, {})
                ),
            ):
                self.assertEqual(redactions_cmd.run(config, "sync"), 0)

            ledger = Ledger.read(root / LEDGER_NAME)

        self.assertEqual(ledger.game_version, "0.9.35.0")

    def test_every_action_is_runnable_without_arguments(self):
        # lefthook invokes check bare, so a required option would break the gate.
        for name in ("check", "sync", "verify"):
            with self.subTest(action=name):
                required = [
                    param
                    for param in self.redactions().commands[name].params
                    if param.required
                ]
                self.assertEqual(required, [])


class CitationDiscoveryTests(unittest.TestCase):
    def test_discovery_skips_tests_and_unsupported_extensions(self):
        repo_root = Path(__file__).resolve().parents[2]

        discovered = iter_citation_files(repo_root)

        self.assertTrue(discovered)
        self.assertFalse([path for path in discovered if "tests" in path.parts])
        self.assertFalse([path for path in discovered if path.suffix == ".md"])

    def test_discovery_includes_new_files_and_skips_ignored_ones(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            (root / ".gitignore").write_text("ignored/\n")
            (root / "tracked.ts").write_text("// tracked\n")
            subprocess.run(["git", "add", "tracked.ts"], cwd=root, check=True)
            (root / "new.cs").write_text("// not yet staged\n")
            (root / "ignored").mkdir()
            (root / "ignored" / "scratch.ts").write_text("// ignored\n")

            discovered = set(iter_citation_files(root))

        self.assertIn(Path("tracked.ts"), discovered)
        self.assertIn(Path("new.cs"), discovered)
        self.assertNotIn(Path("ignored/scratch.ts"), discovered)


if __name__ == "__main__":
    unittest.main()
