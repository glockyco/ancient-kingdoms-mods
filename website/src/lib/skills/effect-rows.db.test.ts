import { expect, test } from "vitest";
import { load } from "../../routes/skills/[id]/+page.server";
import type { SkillDetailPageData } from "../../routes/skills/[id]/+page.server";
import { STAT_FIELDS } from "#lib/generated/stat-vocabulary.ts";
import { BUFF_FIELDS, skillEffectRows } from "./effect-rows.ts";

async function duration(id: string): Promise<string | undefined> {
  const { skill } = (await load({
    params: { id },
  } as Parameters<typeof load>[0])) as SkillDetailPageData;
  return skillEffectRows(skill, { hasDamage: false }).basics.find(
    (row) => row.label === "Duration",
  )?.value;
}

test.each([
  ["cloak_of_shadows", "2s × rank"],
  ["mana_shield", "5m"],
  ["last_sanctuary", "15s"],
  ["divine_favor", "6s + 2s × (rank − 1) & 1s more at rank 5"],
])("%s shows its duration without having a stat bonus", async (id, text) => {
  expect(await duration(id)).toBe(text);
});

test.each(["evacuate", "aura_of_devotion", "reaper_form"])(
  "%s shows no duration, because none applies to it",
  async (id) => {
    expect(await duration(id)).toBeUndefined();
  },
);

test("every stat that the game lets a skill change has an effect row", () => {
  expect(BUFF_FIELDS.map(([field]) => field).sort()).toEqual(
    STAT_FIELDS.filter((field) => field.source === "skill")
      .map((field) => field.field)
      .sort(),
  );
});
