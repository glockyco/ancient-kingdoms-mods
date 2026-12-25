import tempfile
import unittest
from pathlib import Path

from compendium.citations.snapshot import (
    AmbiguousCitationError,
    Snapshot,
    digest,
    is_substantive,
)


class SnapshotTests(unittest.TestCase):
    def make_snapshot(self, directory: str) -> Path:
        root = Path(directory) / "server-scripts"
        (root / "nested").mkdir(parents=True)
        (root / "Player.cs").write_text(
            "alpha  \n\npublic void Method()\n{\n    return;\n}\nomega\n",
            encoding="utf-8",
        )
        (root / "nested" / "Other.cs").write_text("one\ntwo\nthree\n", encoding="utf-8")
        (root / "SNAPSHOT.toml").write_text(
            'game_version = "0.9.26.0"\n'
            'ilspycmd_version = "10.1.1.8388"\n'
            'steam_build_id = "27311325"\n',
            encoding="utf-8",
        )
        return root

    def test_identity_and_literal_resolution(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = Snapshot(self.make_snapshot(directory))
            self.assertEqual(snapshot.identity.game_version, "0.9.26.0")
            self.assertEqual(snapshot.identity.steam_build_id, "27311325")
            self.assertEqual(snapshot.resolve("Player.cs"), "Player.cs")
            self.assertEqual(snapshot.resolve("nested/Other.cs"), "nested/Other.cs")

    def test_basename_ambiguity_is_explicit(self):
        with tempfile.TemporaryDirectory() as directory:
            root = self.make_snapshot(directory)
            (root / "other").mkdir()
            (root / "nested" / "Widget.cs").write_text("one\n", encoding="utf-8")
            (root / "other" / "Widget.cs").write_text("two\n", encoding="utf-8")
            with self.assertRaises(AmbiguousCitationError) as context:
                Snapshot(root).resolve("Widget.cs")
            self.assertEqual(
                context.exception.candidates,
                ("nested/Widget.cs", "other/Widget.cs"),
            )

    def test_literal_path_wins_over_ambiguous_basename(self):
        with tempfile.TemporaryDirectory() as directory:
            root = self.make_snapshot(directory)
            (root / "nested" / "Player.cs").write_text("duplicate\n", encoding="utf-8")
            self.assertEqual(Snapshot(root).resolve("Player.cs"), "Player.cs")
            self.assertEqual(
                Snapshot(root).resolve("nested/Player.cs"), "nested/Player.cs"
            )

    def test_regions_and_digest_relocate_content(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = Snapshot(self.make_snapshot(directory))
            lines = snapshot.region("Player.cs", "3-5")
            self.assertEqual(lines, ["public void Method()", "{", "    return;"])
            sha = snapshot.digest(["alpha  ", "beta"])
            self.assertEqual(sha, digest(["alpha  ", "beta"]))
            self.assertEqual(snapshot.locate("Player.cs", digest(lines), 3), [3])

    def test_out_of_range_and_unknown_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            root = self.make_snapshot(directory)
            (root / "SNAPSHOT.toml").unlink()
            snapshot = Snapshot(root)
            self.assertIsNone(snapshot.identity.game_version)
            self.assertEqual(snapshot.region("Player.cs", "100-110"), [])

    def make_declarations(self, directory: str) -> Snapshot:
        root = Path(directory) / "server-scripts"
        root.mkdir()
        (root / "Combat.cs").write_text(
            """public class Combat : MonoBehaviour
{
\tpublic int damage = 5;

\tpublic float Bonus => Scale(damage);

\tpublic int Rage
\t{
\t\tget
\t\t{
\t\t\treturn damage;
\t\t}
\t}

\t[Command]
\tpublic void Hit(int amount)
\t{
\t\tint Local = amount;
\t\tHit(Local, 1);
\t}

\tpublic void Hit(int amount, int rank)
\t{
\t\tdamage = amount * rank;
\t}

\tprivate static readonly string[] text = new string[2]
\t{
\t\t"loot",
\t\t"Search the chamber"
\t};
}
""",
            encoding="utf-8",
        )
        return Snapshot(root)

    def test_member_returns_every_declaration_and_no_uses(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.make_declarations(directory)
            self.assertEqual(
                snapshot.member("Combat.cs", "damage"), ["\tpublic int damage = 5;"]
            )
            self.assertEqual(
                snapshot.member("Combat.cs", "Bonus"),
                ["\tpublic float Bonus => Scale(damage);"],
            )
            self.assertEqual(len(snapshot.member("Combat.cs", "Rage")), 7)
            hits = snapshot.member("Combat.cs", "Hit")
            self.assertEqual(hits[0], "\t[Command]")
            self.assertEqual(len(hits), 10)
            self.assertIn("\t\tdamage = amount * rank;", hits)
            self.assertEqual(snapshot.member("Combat.cs", "text")[-1], "\t};")

    def test_names_without_a_declaration_return_nothing(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.make_declarations(directory)
            for name in ("Hi", "Local", "Scale", "amount", "NoSuchMember"):
                self.assertEqual(snapshot.member("Combat.cs", name), [], name)

    def test_quoted_key_returns_its_entry(self):
        with tempfile.TemporaryDirectory() as directory:
            snapshot = self.make_declarations(directory)
            self.assertEqual(
                snapshot.member("Combat.cs", "loot"),
                ['\t\t"loot",', '\t\t"Search the chamber"'],
            )

    def test_substantive_detection(self):
        self.assertFalse(is_substantive(["", "  }", "{"]))
        self.assertTrue(is_substantive(["  // comment"]))


if __name__ == "__main__":
    unittest.main()
