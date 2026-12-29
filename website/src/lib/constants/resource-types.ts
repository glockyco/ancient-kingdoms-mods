import type { Topic } from "#lib/icons/topics.ts";

const RESOURCE_TOPICS: Record<string, Topic> = {
  "Fishing Spot": "fishing",
  Plant: "gathering",
  Mineral: "mining",
  "Radiant Spark": "spark",
};

/** The topic of a gathering resource's type. Relics and the like are plain items. */
export const resourceTopic = (type: string): Topic =>
  RESOURCE_TOPICS[type] ?? "item";
