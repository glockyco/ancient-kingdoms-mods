export function validCount(
  value: number | undefined,
  minimum = 1,
): value is number {
  return (
    value !== undefined &&
    Number.isSafeInteger(value) &&
    value >= minimum &&
    value <= 999999
  );
}

export function batchesNeeded(
  quantity: number,
  minimum: number,
  maximum: number,
) {
  if (
    !validCount(quantity) ||
    !Number.isSafeInteger(minimum) ||
    !Number.isSafeInteger(maximum) ||
    minimum < 1 ||
    maximum < minimum
  )
    return null;
  return {
    fewest: Math.ceil(quantity / maximum),
    most: Math.ceil(quantity / minimum),
  };
}

// For independent attempts at fixed skill, failures before the final
// success follow a negative binomial distribution. Start at its mode so
// even large orders never need tiny powers or factorials. Scale the peak
// to one and stop each tail when it no longer changes the sum.
function attemptBudget(successes: number, rate: number, reserve: boolean) {
  if (rate === 10000) return { attempts: successes, completion: 1 };
  const miss = (10000 - rate) / 10000;
  const mode = Math.floor(((successes - 1) * (10000 - rate)) / rate);
  const mean = Math.ceil((successes * 10000) / rate) - successes;
  let left = 1;
  let weight = 1;
  for (let k = mode; k > 0; k--) {
    weight *= k / ((k + successes - 1) * miss);
    if (left + weight === left) break;
    left += weight;
  }
  const nextRatio = (k: number) => ((k + successes) * miss) / (k + 1);
  let total = left;
  weight = 1;
  for (let k = mode; ; k++) {
    weight *= nextRatio(k);
    if (total + weight === total) break;
    total += weight;
  }
  // Both budgets lie at or above the mode. Accumulate until the
  // rounded mean or the first count covering 90% of orders.
  let covered = left;
  let failures = mode;
  weight = 1;
  while (reserve ? covered / total < 0.9 - 1e-12 : failures < mean) {
    weight *= nextRatio(failures);
    covered += weight;
    failures++;
  }
  return { attempts: successes + failures, completion: covered / total };
}

// Source: server-scripts/ArrowBatch.cs:Cost,Maximum — each started hundred costs one ingredient.
export function recipePlan(
  quantity: number | undefined,
  yieldSize: number,
  arrows: boolean,
  successPercent = 100,
  reserve = false,
) {
  if (
    !validCount(quantity) ||
    !validCount(yieldSize) ||
    !(successPercent >= 10 && successPercent <= 100) ||
    (arrows && (quantity > 999 || successPercent !== 100))
  )
    return null;
  const successes = arrows ? 1 : Math.ceil(quantity / yieldSize);
  // Whole skill percentages give success rates in hundredths of a percent.
  const rate = Math.round(successPercent * 100);
  const averageFailures = (successes * (10000 - rate)) / rate;
  const { attempts, completion } = attemptBudget(successes, rate, reserve);
  return {
    successes,
    attempts,
    completion,
    averageFailures,
    produced: arrows ? quantity : successes * yieldSize,
    required: (id: string, amount: number) =>
      arrows
        ? id === "arrow"
          ? quantity
          : Math.ceil(quantity / 100) * amount
        : attempts * amount,
  };
}
