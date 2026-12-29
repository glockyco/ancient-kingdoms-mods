import type { Topic } from "#lib/icons/topics.ts";
import type { ReferenceOutline } from "#lib/components/reference/outline.ts";
import {
  COMBAT_CHAPTERS,
  type CombatChapterId,
} from "#lib/data/combat-outline.ts";

const TOPICS: Record<CombatChapterId, Topic> = {
  targeting: "targeting",
  damage: "combat",
  defense: "defense",
  healing: "healing",
  "buffs-and-debuffs": "gain",
  "crowd-control": "control",
  timing: "time",
  threat: "threat",
  "class-mechanics": "class",
};

/** The combat page's outline: its chapters with their topics. */
export const COMBAT_OUTLINE: ReferenceOutline = COMBAT_CHAPTERS.map(
  (chapter) => ({ ...chapter, icon: TOPICS[chapter.id] }),
);
