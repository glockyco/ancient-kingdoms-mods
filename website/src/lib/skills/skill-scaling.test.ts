import { describe, expect, test } from "vitest";
import type { SkillDetailView } from "#lib/types/skills.ts";
import {
  scalingColumns,
  computeScalingValue,
  rageCostLabel,
  showLevelScaling,
} from "./skill-scaling";

function skill(overrides: Partial<SkillDetailView> = {}): SkillDetailView {
  return {
    max_level: 5,
    duration_base: 0,
    duration_per_level: 0,
    ...overrides,
  } as SkillDetailView;
}

describe("skill rank scaling", () => {
  test("a Rage cost range uses the shared range format", () => {
    expect(rageCostLabel({ base_value: 10, bonus_per_level: 5 }, 0, 5)).toBe(
      "10 - 30 by rank",
    );
  });

  test("rounds the reduced rank total up once", () => {
    const [cost] = scalingColumns(
      skill({
        energy_cost: { base_value: 25, bonus_per_level: 25 },
        energy_cost_reduction: 0.5,
      }),
    );
    expect([1, 2, 3, 4].map((rank) => computeScalingValue(cost, rank))).toEqual(
      ["13", "25", "38", "50"],
    );
  });
  test("Wild Strike adds 20% auto attack damage per rank", () => {
    const [bonus] = scalingColumns(skill({ id: "wild_strike" }));
    expect(
      [1, 2, 3, 4, 5].map((rank) => computeScalingValue(bonus, rank)),
    ).toEqual(["+20%", "+40%", "+60%", "+80%", "+100%"]);
  });
  test("scroll-only skills omit unused costs and timing", () => {
    const subject = skill({
      mana_cost: { base_value: 500, bonus_per_level: 10 },
      cast_time: { base_value: 1, bonus_per_level: 0.1 },
      cooldown: { base_value: 60, bonus_per_level: -10 },
      damage: { base_value: 10, bonus_per_level: 5 },
    });
    expect(scalingColumns(subject, true).map((col) => col.field)).toEqual([
      subject.damage,
    ]);
    expect(scalingColumns(subject).length).toBe(4);
  });
  test("time values never display below zero and percentages keep quarter points", () => {
    const cooldown = scalingColumns(
      skill({ cooldown: { base_value: 60, bonus_per_level: -10 } }),
    )[0];
    expect(computeScalingValue(cooldown, 8)).toBe("0s");
    const block = scalingColumns(
      skill({
        block_chance_bonus: { base_value: -0.02, bonus_per_level: -0.0025 },
      }),
    )[0];
    expect(computeScalingValue(block, 2)).toBe("−2.25%");
    expect(computeScalingValue(block, 4)).toBe("−2.75%");
  });
  test("equal Blood Pact percentages share one conversion column", () => {
    const columns = scalingColumns(
      skill({
        is_necromancer_blood_pact: true,
        health_cost_percent: { base_value: 0.05, bonus_per_level: 0.05 },
        mana_restored_percent: { base_value: 0.05, bonus_per_level: 0.05 },
      }),
    );
    expect(columns).toHaveLength(1);
    expect(computeScalingValue(columns[0], 3)).toBe("15%");
  });
  test("only nonzero per-rank fields produce columns, including decreasing values", () => {
    const columns = scalingColumns(
      skill({
        damage: { base_value: 10, bonus_per_level: 0 },
        mana_cost: { base_value: 10, bonus_per_level: -2 },
        cooldown: { base_value: 2, bonus_per_level: 1 },
      }),
    );
    expect(columns.map((col) => col.field)).toEqual([
      { base_value: 10, bonus_per_level: -2 },
      { base_value: 2, bonus_per_level: 1 },
    ]);
    expect(computeScalingValue(columns[0], 3)).toBe("6");
    expect(computeScalingValue(columns[1], 3)).toBe("4s");
  });
  test("duration scales only upward and is excluded for Reaper Form", () => {
    expect(
      scalingColumns(skill({ duration_base: 4, duration_per_level: 2 }))[0]
        .field,
    ).toEqual({ base_value: 4, bonus_per_level: 2 });
    expect(scalingColumns(skill({ duration_per_level: -2 }))).toEqual([]);
    expect(
      scalingColumns(
        skill({ duration_per_level: 2, is_necromancer_reaper_form: true }),
      ),
    ).toEqual([]);
  });
  test("negative regeneration is displayed as a positive damage or drain magnitude", () => {
    const columns = scalingColumns(
      skill({
        healing_per_second_bonus: { base_value: -2, bonus_per_level: -3 },
        health_percent_per_second_bonus: {
          base_value: -0.1,
          bonus_per_level: -0.05,
        },
      }),
    );
    expect(columns.map((col) => computeScalingValue(col, 3))).toEqual([
      "8",
      "20%",
    ]);
  });
  test("the table needs multiple ranks and either a scaling column or scroll mastery", () => {
    const columns = scalingColumns(
      skill({ damage: { base_value: 1, bonus_per_level: 1 } }),
    );
    expect(showLevelScaling(skill(), [], false)).toBe(false);
    expect(showLevelScaling(skill(), [], true)).toBe(true);
    expect(showLevelScaling(skill(), columns, false)).toBe(true);
    expect(showLevelScaling(skill({ max_level: 1 }), columns, true)).toBe(
      false,
    );
  });
});
