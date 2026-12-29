import { ceilToInt, floorToInt, iround } from "./unity-math";

/*
 * Recomputes the lines of worked examples from the text a reader sees, for the tests. A
 * number is shown with at most two decimals, so it stands for a small range, and a line is
 * right when its arithmetic can give the value it shows.
 */

type Range = readonly [low: number, high: number];

const NUMBER = /^(\d[\d\u202F]*(?:\.\d+)?)(%|h|m|s)?(?![\w%])/;
const SECONDS_PER = { h: 3600, m: 60, s: 1 } as const;

/** The values a shown number can stand for. One with two or more decimals may be rounded. */
function shown(text: string, unit: string | undefined): Range {
  const decimals = text.split(".")[1]?.length ?? 0;
  const value = Number(text.replaceAll("\u202F", ""));
  const slack = decimals >= 2 ? 0.5 * 10 ** -decimals : 0;
  const factor =
    unit === "%"
      ? 0.01
      : unit
        ? SECONDS_PER[unit as keyof typeof SECONDS_PER]
        : 1;
  return [(value - slack) * factor, (value + slack) * factor];
}

const overlaps = (a: Range, b: Range): boolean =>
  a[1] >= b[0] - 1e-9 && a[0] <= b[1] + 1e-9;
const spread = (values: number[]): Range => [
  Math.min(...values),
  Math.max(...values),
];
const combine = (
  left: Range,
  right: Range,
  operation: (a: number, b: number) => number,
): Range => spread(left.flatMap((a) => right.map((b) => operation(a, b))));

/** Evaluates the arithmetic of a line. Throws on words it does not know. */
function evaluate(source: string): Range {
  let rest = source.trim();
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const match = pattern.exec(rest);
    if (match) rest = rest.slice(match[0].length).trimStart();
    return match;
  };
  function atom(): Range {
    const call = take(/^(floor|round)?\s*\(/);
    if (call) {
      const inner = sum();
      if (!take(/^\)/)) throw new Error(`Unclosed bracket in "${source}"`);
      if (call[1] === "floor") return inner.map(floorToInt) as unknown as Range;
      if (call[1] === "round") return inner.map(iround) as unknown as Range;
      return inner;
    }
    if (take(/^√/)) return atom().map(Math.sqrt) as unknown as Range;
    if (take(/^−/)) return combine([0, 0], atom(), (a, b) => a - b);
    const pick = take(/^(smaller|larger) of /i);
    if (pick) {
      const left = sum();
      if (!take(/^and /)) throw new Error(`No second value in "${source}"`);
      const choose = pick[1].toLowerCase() === "smaller" ? Math.min : Math.max;
      const right = sum();
      return [choose(left[0], right[0]), choose(left[1], right[1])];
    }
    const number = take(NUMBER);
    if (!number) throw new Error(`Cannot read "${rest}" in "${source}"`);
    let value = shown(number[1], number[2]);
    if (take(/^percentage points?/)) value = [value[0] / 100, value[1] / 100];
    take(/^for (?:the level difference|a dungeon)(?= |$)/);
    // A duration from a minute up is written in parts and in whole seconds.
    if (number[2] === "h" || number[2] === "m") {
      for (let part = take(NUMBER); part; part = take(NUMBER))
        value = combine(value, shown(part[1], part[2]), (a, b) => a + b);
      value = [value[0] - 0.5, value[1] + 0.5];
    }
    return value;
  }
  function power(): Range {
    const base = atom();
    return take(/^(?:raised to|to the power of) /)
      ? combine(base, atom(), (a, b) => a ** b)
      : base;
  }
  function product(): Range {
    let value = power();
    for (let sign = take(/^[×÷]/); sign; sign = take(/^[×÷]/)) {
      const multiply = sign[0] === "×";
      value = combine(value, power(), (a, b) => (multiply ? a * b : a / b));
    }
    return value;
  }
  function sum(): Range {
    let value = product();
    for (let sign = take(/^[+−]/); sign; sign = take(/^[+−]/)) {
      const add = sign[0] === "+";
      const right = product();
      value = add
        ? [value[0] + right[0], value[1] + right[1]]
        : [value[0] - right[1], value[1] - right[0]];
    }
    return value;
  }
  const value = sum();
  // Units after the last number, such as "576 gold", say what the value counts.
  if (rest && !/^[A-Z]?[a-z]+(?: [A-Z]?[a-z]+)*$|^XP$/.test(rest))
    throw new Error(`Cannot read "${rest}" in "${source}"`);
  return value;
}

const ROUNDING = {
  rounded: iround,
  "rounded up": ceilToInt,
  "rounded down": floorToInt,
} as const;

/** The range a result stands for: a result drops trailing zeros, so 10% can be 9.995%. */
function roundedValue(text: string): Range {
  const [low, high] = evaluate(text);
  const slack = /percentage point/.test(text)
    ? 0.0005
    : text.includes("%")
      ? 0.00005
      : /\d[hms]\b/.test(text)
        ? 0.005
        : 0.0005;
  return low === high ? [low - slack, high + slack] : [low, high];
}

/** What is wrong with a line of a worked example, or null when its arithmetic holds. */
export function workingError(line: string): string | null {
  const body = line.slice(line.indexOf(": ") + 2);
  const end = body.indexOf(", ", body.indexOf(" = "));
  const sides = (end < 0 ? body : body.slice(0, end)).split(" = ");
  const notes = end < 0 ? [] : body.slice(end + 2).split(", ");
  // Some lines only state a value, such as one the reader looks up in a table.
  if (sides.length < 2 || !/[+−×÷√]|(?:smaller|larger) of/i.test(sides[0]))
    return null;
  if (!/\d/.test(sides.at(-1)!)) return null;
  try {
    const result = roundedValue(sides.at(-1)!);
    const rounding = notes.find((note) => note in ROUNDING) as
      keyof typeof ROUNDING | undefined;
    for (const side of sides.slice(0, -1)) {
      let [low, high] = evaluate(side);
      // A line of percentage points names the unit once, at its end.
      if (
        /percentage point/.test(sides.at(-1)!) &&
        !/%|percentage/.test(side)
      ) {
        low /= 100;
        high /= 100;
      }
      // The game computes with single precision, which moves a value by a few millionths.
      const noise = Math.max(Math.abs(low), Math.abs(high)) * 2e-6 + 1e-9;
      low -= noise;
      high += noise;
      if (rounding) [low, high] = [low, high].map(ROUNDING[rounding]);
      if (!overlaps([low, high], result))
        return `"${line}" gives ${low === high ? low : `${low} to ${high}`}`;
    }
    for (const note of notes) {
      const limit = /^(limited|raised) to (?:rank |the )?(\S+)/.exec(note);
      if (!limit) continue;
      const bound = evaluate(limit[2]);
      const value = evaluate(sides.at(-1)!);
      const change = bound[0] + bound[1] - value[0] - value[1];
      if (limit[1] === "raised" ? change <= 0 : Math.abs(change) < 1e-9)
        return `"${line}" names a limit that changes nothing`;
    }
  } catch (error) {
    return (error as Error).message;
  }
  return null;
}
