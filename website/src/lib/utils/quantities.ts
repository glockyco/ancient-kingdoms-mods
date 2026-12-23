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

// Source: server-scripts/ArrowBatch.cs:Cost,Maximum — each started hundred costs one ingredient.
export function recipePlan(
  quantity: number | undefined,
  yieldSize: number,
  arrows: boolean,
  failures: number | undefined,
) {
  if (
    !validCount(quantity) ||
    !validCount(failures, 0) ||
    !validCount(yieldSize) ||
    (arrows && (quantity > 999 || failures > 0))
  )
    return null;
  const successes = arrows ? 1 : Math.ceil(quantity / yieldSize);
  return {
    successes,
    produced: arrows ? quantity : successes * yieldSize,
    required: (id: string, amount: number) =>
      arrows
        ? id === "arrow"
          ? quantity
          : Math.ceil(quantity / 100) * amount
        : (successes + failures) * amount,
  };
}
