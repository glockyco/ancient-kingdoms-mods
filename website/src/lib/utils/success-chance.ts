export function getSuccessChanceColor(chance: number): string {
  if (chance >= 100) return "text-green-800 dark:text-green-300";
  if (chance >= 75) return "text-lime-800 dark:text-lime-300";
  if (chance >= 50) return "text-yellow-800 dark:text-yellow-300";
  if (chance >= 25) return "text-orange-800 dark:text-orange-300";
  return "text-red-800 dark:text-red-300";
}
