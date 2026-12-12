import { describe, expect, it } from "vitest";
import { parseInstallGuide } from "./install-steps";

describe("parseInstallGuide", () => {
  it("keeps a list item with a colon for every reader and a system's note for that system", () => {
    const guide = parseInstallGuide(
      [
        "## Install",
        "- Plugins folder: copy the updater",
        "- version.dll",
        "- Mac with CrossOver: add the Wine setting\n- Steam Deck or Linux: set the Launch Options",
      ].join("\n\n"),
    );

    expect(guide.steps[0].blocks).toEqual([
      { kind: "list", items: ["Plugins folder: copy the updater"] },
      { kind: "list", items: ["version.dll"] },
      {
        kind: "notes",
        notes: [
          { label: "Mac with CrossOver", text: "add the Wine setting" },
          { label: "Steam Deck or Linux", text: "set the Launch Options" },
        ],
      },
    ]);
  });

  it("refuses a list that mixes a system's note with items", () => {
    expect(() =>
      parseInstallGuide(
        "## Install\n\n- version.dll\n- Mac with CrossOver: add the Wine setting",
      ),
    ).toThrow("mixes system notes and items");
  });
});
