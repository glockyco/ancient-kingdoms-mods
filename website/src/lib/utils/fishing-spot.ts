export function fishingSpotBaseId(id: string): string {
  return id.replace(/_[0-9a-f]{8}$/u, "");
}
