import { describe, expect, it } from "vitest";
import { QUALITY_IDS, QUALITY_NAMES, getQualityName } from "./quality";
import { getQualityTextColorClass } from "#lib/utils/format.ts";

describe("item quality constants", () => {
  it("maps game quality 5 to Mythic", () => {
    expect(QUALITY_NAMES[5]).toBe("Mythic");
    expect(QUALITY_IDS[5]).toBe("mythic");
    expect(getQualityName(5)).toBe("Mythic");
    expect(getQualityTextColorClass(5)).toBe("text-quality-text-mythic");
  });

  it("keeps unknown qualities on the Common fallback", () => {
    expect(getQualityName(99)).toBe("Common");
    expect(getQualityTextColorClass(99)).toBe("text-quality-text-common");
  });
});
