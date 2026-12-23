- [x] Prioritize the current objective, skill effect and NPC services.
- [x] Simplify guide navigation and separate optional planning from routine lookups.
- [x] Remove redundant controls and facts on item and related pages.
- [x] Verify desktop and phone layouts, direct links and interactions.

## Local verification

Reviewed the dark desktop and phone layouts at 1440 and 390 CSS pixels. Compared Inventory, Experience, Mercenary Stats, Herbalism, Fishing, Cooking, Valaark, Elaris Moonwhisper, The Alchemist Apprentice I, Shadowstrike, Greater Potion of Healing, Twilight Forest, Rogue, Elven Kingdom, Unpowered Imperial Executioner, Bellflower, Sapphire and Valaark's Worldheart.

Checked direct links, keyboard disclosure, the harvest estimate, recipe inputs after Back, and quest and recipe destinations in Chromium. The interaction sweep included 840 pixels and 320 pixels in light mode. Checked Bellflower without scripts at 320 pixels.

The local production preview suite passed on the first build. After the faction, encounter, rounding and material layout refinements, reran the affected browser cases on the development server, type checks and all 1,791 unit tests. No deployment.

## Follow-up review

- [x] Compare all 13 profession cards and guides. Lead with the activity and outcome, keeping the limits on Hunter drops, Alchemy effects and Adventurer rewards. Put harvest thresholds beside the instructions.
- [x] Keep the equipment tooltip visible beside its recipe on desktop. Check long ingredient names and quantities together on phones.
- [x] Check spawn names, monster names and class gear for avoidable line breaks and truncation. Keep optional planners visually secondary.
- [x] Explain Shadowstrike scaling with the damage calculation. Remove the defect report and enforce straight quotes in authored copy.

Reviewed the profession pages in dark mode at 1440 and 390 CSS pixels. Checked the Scepter recipe, Herbalism disclosure and monster and Rogue equipment lists at 1440, 1024, 390 and 320 pixels, including light mode at 320. Tested sorting and the static crafting links at all four widths.

The local production preview suite passed before the final wording and layout refinements. Reran the affected cases locally, plus type checks and 1,799 unit tests. No deployment.
