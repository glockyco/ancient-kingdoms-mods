import { expect, test } from "vitest";
import { TOPICS } from "./topics.ts";

test("no symbol stands for two topics", () => {
  const topics = Object.entries(TOPICS);
  const shared = topics.filter(([topic, { icon }]) =>
    topics.some(([other, value]) => other !== topic && value.icon === icon),
  );
  expect(shared.map(([topic]) => topic)).toEqual([]);
});
