import { describe, expect, test } from "vitest";
import { query } from "#lib/db.server.ts";
import { formatSkillEffect } from "#lib/utils/formatSkillEffect.ts";
import { skillEffectInputs, skillEffectSummaries } from "./skillEffects.server";

function summary(id: string): string {
  const [effect] = skillEffectSummaries([id]);
  return effect;
}

function playerClasses(id: string): string[] {
  const [row] = query<{ player_classes: string | null }>(
    "SELECT player_classes FROM skills WHERE id = ?",
    [id],
  );
  return JSON.parse(row?.player_classes ?? "[]") as string[];
}

test("the Bard guide examples match the exported shares of the Charisma bonus", () => {
  const songs = query<{ id: string; share: number; spellHaste: number }>(
    `SELECT id, charisma_power_bonus_multiplier AS share,
            spell_haste_charisma_multiplier AS spellHaste
     FROM skills WHERE id IN ('anthem_of_focus', 'march_of_celerity')
     ORDER BY id`,
  );
  expect(songs).toMatchObject([
    { id: "anthem_of_focus", share: 0.5 },
    { id: "march_of_celerity", share: 0.7, spellHaste: 0.5 },
  ]);
});

describe("skill effect summaries", () => {
  test("resolve a skill only monsters cast at their fixed rank", () => {
    expect(
      query<{ runtime_level: number }>(
        "SELECT DISTINCT runtime_level FROM monster_skills WHERE skill_id = 'ant_attack'",
      ),
    ).toEqual([{ runtime_level: 0 }]);

    const listed = summary("ant_attack");
    const [atRuntimeLevel] = skillEffectInputs([
      { id: "ant_attack", runtimeLevel: 0 },
    ]);
    expect(listed).toBe(formatSkillEffect(atRuntimeLevel));
    expect(listed).toContain("0.9% stun");
    expect(listed).not.toContain("rank");
  });

  test("keep the rank formula of a skill players also cast", () => {
    expect(playerClasses("dragons_breath")).toContain("wizard");
    expect(
      query<{ runtime_level: number }>(
        "SELECT runtime_level FROM monster_skills WHERE skill_id = 'dragons_breath'",
      ).some((usage) => usage.runtime_level === 0),
    ).toBe(true);
    expect(summary("dragons_breath")).toContain("rank");
  });

  test("keep the maximum-health cost of a player buff", () => {
    expect(playerClasses("enrage")).toContain("warrior");
    expect(summary("enrage")).toContain("−50% max hp");
  });

  test("state a rank formula from its rank-1 value and subtract the weapon Archer Shot loses", () => {
    const archerShot = summary("archer_shot");
    expect(archerShot).toContain("1 + 4 × (rank − 1)");
    expect(archerShot).toContain("− main-hand base dmg");
  });

  test("note how the caster's attribute scales a heal, a buff and a damage over time", () => {
    // Source: server-scripts/Wisdom.cs:GetHealBonus,GetHealingPerSecondBuffBonus — direct heals and short heals over time scale differently.
    expect(summary("healing")).toContain("0.3% more per WIS");
    expect(summary("early_spring")).toContain("0.4% more per WIS");
    expect(summary("fortitude")).toContain("+160% of WIS");
    expect(summary("venom_of_the_grave")).toContain("% of INT");
  });

  test("note no attribute where the caster contributes none", () => {
    // A companion's debuff and a scroll's add no attribute bonus.
    expect(summary("rotting_touch")).not.toContain(" per ");
    expect(summary("witherbind")).not.toContain(" per ");
  });

  test("give a song one song power note", () => {
    expect(summary("bulwark_chant").match(/per CHA/g)).toHaveLength(1);
  });

  test("state Sacred Oath's duration on Hallowed Edge, which gives it", () => {
    const [oath] = query<{ duration: number }>(
      "SELECT duration_base AS duration FROM skills WHERE id = 'sacred_oath'",
    );
    expect(summary("hallowed_edge")).toContain(`within ${oath.duration}s`);
  });

  test("name the players a mercenary's area heal reaches", () => {
    expect(summary("light_of_the_heavens")).toContain("heals you, your party");
  });

  test("tell a mercenary Paladin's aura from a player's", () => {
    // Source: server-scripts/PaladinAuraSkill.cs:WisdomBonus,Empowered — Wisdom counts less for a mercenary's aura, which is never empowered.
    expect(summary("aura_of_retribution")).toContain("+120% of WIS");
    expect(summary("aura_of_retribution")).toContain("spends 3 Conviction");
    expect(summary("mercenary_aura_of_retribution")).toContain(
      "+90% of mercenary WIS",
    );
    expect(summary("mercenary_aura_of_retribution")).not.toContain(
      "Conviction",
    );
    expect(summary("aura_of_sanctuary")).toContain("+1 per 20 WIS");
    expect(summary("mercenary_aura_of_sanctuary")).toContain(
      "+1 per 25 mercenary WIS",
    );
  });

  test("count the maximum Hit Points share in a thrown shield's threat", () => {
    // Source: server-scripts/TargetProjectileSkill.cs:ThrowsShield,Apply.
    expect(summary("shield_of_judgment")).toContain("1/3 of caster max hp");
  });
});
