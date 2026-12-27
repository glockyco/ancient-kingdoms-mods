import { describe, expect, it } from "vitest";
import type { RespawnInfo } from "#lib/types/respawn.ts";
import { requireLinearValue, linearAt } from "./linear-value";
import { parseLinear } from "./parseLinear";
import { formatRespawnTime, formatRespawnChance } from "./respawn";

const timer = (min: number, max = min) => ({
  respawn_time_min: min,
  respawn_time_max: max,
});
const chance = (min: number, max = min) => ({
  respawn_probability_min: min,
  respawn_probability_max: max,
});

const spawn: RespawnInfo = {
  ...timer(0),
  ...chance(1),
  spawn_time_start: 0,
  spawn_time_end: 0,
  special_spawn_type: null,
};

describe("linear progression and respawn boundaries", () => {
  // Source: server-scripts/LinearInt.cs:Get and LinearFloat.cs:Get.
  it("keeps negative and zero coefficients through level progression", () => {
    const value = requireLinearValue(
      '{"base_value":-2,"bonus_per_level":3}',
      "damage",
    );
    expect(linearAt(value, 1)).toBe(-2);
    expect(linearAt(value, 2)).toBe(1);
    expect(linearAt(value, 0)).toBe(-5);
    expect(
      linearAt(
        requireLinearValue({ base_value: 0, bonus_per_level: -0.5 }, "bonus"),
        3,
      ),
    ).toBe(-1);
    expect(() => requireLinearValue(undefined, "damage")).toThrow();
    expect(() => requireLinearValue('{"base_value":1}', "damage")).toThrow();
  });

  it("omits all-zero optional values without omitting negative progression", () => {
    expect(parseLinear('{"base_value":0,"bonus_per_level":0}')).toBeNull();
    expect(parseLinear('{"base_value":0,"bonus_per_level":-2}')).toEqual({
      base_value: 0,
      bonus_per_level: -2,
    });
    expect(parseLinear('{"base_value":-1,"bonus_per_level":0}')).toEqual({
      base_value: -1,
      bonus_per_level: 0,
    });
    expect(parseLinear("broken")).toBeNull();
    expect(parseLinear(null)).toBeNull();
  });

  it("formats zero, negative, timed and blocked respawns", () => {
    expect(formatRespawnTime(spawn)).toBe("-");
    expect(formatRespawnTime({ ...spawn, ...timer(-2) })).toBe("-");
    expect(formatRespawnTime({ ...spawn, ...timer(90) })).toBe("1m 30s");
    expect(
      formatRespawnTime({
        ...spawn,
        respawn_time_min: null,
        respawn_time_max: null,
      }),
    ).toBe("-");
    expect(formatRespawnChance(spawn)).toBe("-");
    expect(formatRespawnChance({ ...spawn, ...chance(0) })).toBe("0%");
    expect(formatRespawnChance({ ...spawn, ...chance(0.125) })).toBe("13%");
    expect(
      formatRespawnChance({
        ...spawn,
        respawn_probability_min: null,
        respawn_probability_max: null,
      }),
    ).toBe("-");
  });

  it("gives a range when creatures of one name differ", () => {
    expect(formatRespawnTime({ ...spawn, ...timer(270, 675) })).toBe(
      "4m 30s - 11m 15s",
    );
    expect(formatRespawnChance({ ...spawn, ...chance(0.25, 1) })).toBe(
      "25% - 100%",
    );
  });
});
