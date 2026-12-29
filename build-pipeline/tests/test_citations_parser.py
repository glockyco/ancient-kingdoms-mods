import unittest
from pathlib import Path

from compendium.citations.parser import parse_block, parse_file


class ParserTests(unittest.TestCase):
    def test_canonical_file_and_member_forms(self):
        cases = [
            (
                "Source: server-scripts/Skills.cs:StartCast (cast reduction), Skills.cs:FinishCast (flat cooldown), Combat.cs:haste (cap)",
                [
                    ("Skills.cs", "StartCast"),
                    ("Skills.cs", "FinishCast"),
                    ("Combat.cs", "haste"),
                ],
            ),
            (
                "Source: server-scripts/uMMORPG.Scripts.PlayerAttributes/Charisma.cs:GetBonus — discount",
                [("uMMORPG.Scripts.PlayerAttributes/Charisma.cs", "GetBonus")],
            ),
            (
                "Source: server-scripts/Player.cs:HasDetectTraps and Trap.cs:OnClick,",
                [("Player.cs", "HasDetectTraps"), ("Trap.cs", "OnClick")],
            ),
            (
                "Source: server-scripts/BackpackItem.cs:isUnique,numSlots",
                [("BackpackItem.cs", "isUnique"), ("BackpackItem.cs", "numSlots")],
            ),
            (
                "Source: server-scripts/AugmentItem.cs isDefensiveAugment",
                [("AugmentItem.cs", None)],
            ),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertEqual(parse_block(source), expected)

    def test_parentheses_hide_numbers_and_scripts(self):
        self.assertEqual(
            parse_block(
                "Source: server-scripts/Utils.cs:price (price = 10000, as Npc.cs:Pay says)"
            ),
            [("Utils.cs", "price")],
        )

    def test_line_numbers_are_reported_as_such(self):
        references = parse_file(
            Path("example.ts"),
            "// Source: server-scripts/Pet.cs:OnAggro,292-306, 410 and 512-520 — claim\n",
        )
        self.assertEqual(
            [(reference.locator, reference.is_line_number) for reference in references],
            [("OnAggro", False), ("292-306", True), ("410", True), ("512-520", True)],
        )

    def test_a_block_runs_over_every_line_that_names_a_script(self):
        references = parse_file(
            Path("example.ts"),
            """const before = 1;
// Sources: server-scripts/GameManager.cs:TryUse,
// server-scripts/Player.cs:Remove,
// server-scripts/Monster.cs:Apply;
// server-scripts/AreaDamageSkill.cs:Hit.
// This prose contains 2000 but is not a citation.
""",
        )
        self.assertEqual(
            [
                (reference.file, reference.locator, reference.line)
                for reference in references
            ],
            [
                ("GameManager.cs", "TryUse", 2),
                ("Player.cs", "Remove", 3),
                ("Monster.cs", "Apply", 4),
                ("AreaDamageSkill.cs", "Hit", 5),
            ],
        )

    def test_every_citation_on_a_line_is_read(self):
        references = parse_file(
            Path("page.svelte"),
            "<!-- Source: server-scripts/A.cs:One — first --><!-- Source: server-scripts/B.cs:Two — second -->\n",
        )
        self.assertEqual(
            [
                (reference.file, reference.locator, reference.claim)
                for reference in references
            ],
            [("A.cs", "One", "first"), ("B.cs", "Two", "second")],
        )

    def test_a_claim_runs_to_the_end_of_its_comment(self):
        cases = {
            "// Source: server-scripts/A.cs:One — starts here\n// and ends here.\nconst x = 1;\n": "starts here and ends here.",
            "/**\n * Source: server-scripts/A.cs:One — starts here\n * and ends here.\n *\n * Other text.\n */\n": "starts here and ends here.",
            "<!-- Source: server-scripts/A.cs:One — starts here\n     and ends here. -->\n<p>Text</p>\n": "starts here and ends here.",
            "// Source: server-scripts/A.cs:One. Starts here\n// and ends here.\n": "Starts here and ends here.",
            "// Source: server-scripts/A.cs:One — ends here\n// Source: server-scripts/B.cs:Two — other\n": "ends here",
        }
        for text, claim in cases.items():
            with self.subTest(text=text):
                self.assertEqual(
                    parse_file(Path("example"), text)[0].claim,
                    claim,
                )


if __name__ == "__main__":
    unittest.main()
