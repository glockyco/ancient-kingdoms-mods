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
