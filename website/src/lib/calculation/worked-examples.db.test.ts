import { render } from "svelte/server";
import type { Component } from "svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { query } from "#lib/db.server.ts";
import type { Calculation, CalculationInput } from "#lib/types/calculation.ts";
import {
  BUFF_EFFECTS,
  avoidanceCalculation,
  buffCalculation,
  healingCalculation,
  mitigationCalculation,
} from "./combat";
import * as inputs from "./inputs";
import { mercenaryHiringOdds } from "./mercenary-stats";
import { workingError } from "./recompute";
import { npcReputation, reputationExample } from "./reputation";

// Every calculation a page shows passes through this component, so rendering the pages
// finds the calculations, including one a page gains later.
const recorded = vi.hoisted(() => [] as unknown[]);
vi.mock("#lib/components/Calculation.svelte", () => ({
  default: (_: unknown, props: { calculation: unknown }) => {
    recorded.push(props.calculation);
  },
}));
vi.mock("$app/navigation", async (original) => ({
  ...(await original<object>()),
  snapshot: () => {},
}));

/** The values worth trying for an input: its limits, the default and odd ones between. */
function samples(input: CalculationInput): number[] {
  if (input.choices) return input.choices.map(({ value }) => value);
  if (input.options) return [...input.options];
  const { min, max, value } = input;
  const between =
    input.unit === "%"
      ? [value / 3, 0.07, 0.123]
      : [1, 7, 33, 151, 999, 12_345];
  return [value, min, max, ...between].filter((n) => n >= min && n <= max);
}

function errors(calculation: Calculation): string[] {
  if (!calculation.example) return [];
  const all = calculation.inputs ?? [];
  const start = Object.fromEntries(all.map(({ key, value }) => [key, value]));
  const cases = [start];
  // Each value of one input meets the defaults and one other mix of the rest.
  for (const [index, input] of all.entries())
    for (const [at, value] of samples(input).entries()) {
      cases.push({ ...start, [input.key]: value });
      cases.push({
        ...Object.fromEntries(
          all.map((other, position) => {
            const values = samples(other);
            return [other.key, values[(at + index + position) % values.length]];
          }),
        ),
        [input.key]: value,
      });
    }
  return cases.flatMap((values) =>
    calculation.example!(values).working.flatMap((line) => {
      const error = workingError(line);
      return error ? [error] : [];
    }),
  );
}

const unique = (found: string[]) => [...new Set(found)];

beforeEach(() => {
  recorded.length = 0;
});

test.each([
  ["Damage: 100 × 1.5 = 150", null],
  ["Damage: 101 × 50% = 50, rounded", null],
  ["Damage: 101 × 50% = 51, rounded up", null],
  ["Share: 33.33% × 3 = 100%", null],
  ["Price: 720 − 144 = 577 gold", "576"],
  ["Damage: 100 × 50% = 51, rounded", "50"],
  ["Bonus: 100 × 0.4% = 40%, limited to 40%", "changes nothing"],
])("reads %s", (line, problem) => {
  if (problem) expect(workingError(line)).toContain(problem);
  else expect(workingError(line)).toBeNull();
});

const pages = import.meta.glob<{ default: Component<{ data: unknown }> }>([
  "/src/routes/mechanics/**/+page.svelte",
  "/src/routes/mercenaries/+page.svelte",
]);
const loads = import.meta.glob<{ load?: (event: unknown) => unknown }>([
  "/src/routes/mechanics/**/+page.server.ts",
  "/src/routes/mercenaries/+page.server.ts",
]);

async function renderPage(path: string, params = {}): Promise<void> {
  const page = await pages[path]();
  const server = await loads[path.replace(".svelte", ".server.ts")]?.();
  const data = await server?.load?.({ params, setHeaders: () => {} });
  void (await render(page.default, { props: { data } })).body;
}

describe("the arithmetic of the worked examples holds", () => {
  test("on the mechanics and mercenary pages", async () => {
    const wrong: string[] = [];
    for (const path of Object.keys(pages)) {
      recorded.length = 0;
      await renderPage(path);
      const found = (recorded as Calculation[]).flatMap(errors);
      wrong.push(...unique(found).map((error) => `${path}: ${error}`));
    }
    expect(wrong).toEqual([]);
  }, 120_000);

  test("for the choices a reader makes on those pages", () => {
    const calculations = [
      ...Object.keys(BUFF_EFFECTS).map((effect) =>
        buffCalculation(effect as keyof typeof BUFF_EFFECTS),
      ),
      avoidanceCalculation(true),
      healingCalculation(true),
      mitigationCalculation(inputs.MAGIC_RESIST, "magic_resist"),
      mercenaryHiringOdds(0.25, 0.037, 812),
      reputationExample(12, 3210),
      npcReputation(33, false),
    ];
    expect(unique(calculations.flatMap(errors))).toEqual([]);
  });

  test("on every skill page", async () => {
    const { default: Page } =
      await import("../../routes/skills/[id]/+page.svelte");
    const { load } = await import("../../routes/skills/[id]/+page.server");
    const wrong: string[] = [];
    let examples = 0;
    for (const { id } of query<{ id: string }>("SELECT id FROM skills")) {
      recorded.length = 0;
      const data = await load({ params: { id } } as never);
      void (await render(Page as never, { props: { data } as never })).body;
      examples += recorded.length;
      const found = (recorded as Calculation[]).flatMap(errors);
      wrong.push(...unique(found).map((error) => `${id}: ${error}`));
    }
    expect(examples).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  }, 120_000);
});
