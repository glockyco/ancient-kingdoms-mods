import type { RGB } from "#lib/map/marker-registry.ts";

export function rgbToColor(
  color: RGB | readonly [number, number, number, number],
): string {
  if (color.length === 4) {
    return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${color[3] / 255})`;
  }
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}
