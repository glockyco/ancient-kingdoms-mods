import { NPC_ROLE_BITS } from "#lib/types/map.ts";
import { MAP_ROLE_NAMES } from "#lib/utils/roles.ts";

/**
 * Calculate tooltip position with screen edge detection.
 * Flips position when tooltip would overflow viewport edges.
 */
export function calculateTooltipPosition(
  mouseX: number,
  mouseY: number,
  tooltipWidth: number,
  tooltipHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  offset = 12,
  edgePadding = 8,
): { left: number; top: number } {
  // Default: bottom-right of cursor
  let left = mouseX + offset;
  let top = mouseY + offset;

  // Flip horizontal if would overflow right edge
  if (left + tooltipWidth + edgePadding > viewportWidth) {
    left = mouseX - tooltipWidth - offset;
  }

  // Flip vertical if would overflow bottom edge
  if (top + tooltipHeight + edgePadding > viewportHeight) {
    top = mouseY - tooltipHeight - offset;
  }

  // Resize can leave the last pointer coordinates outside the new viewport.
  return {
    left: Math.max(
      edgePadding,
      Math.min(left, viewportWidth - tooltipWidth - edgePadding),
    ),
    top: Math.max(
      edgePadding,
      Math.min(top, viewportHeight - tooltipHeight - edgePadding),
    ),
  };
}

/**
 * Check if an NPC has a specific role via bitmask.
 */
export function hasNpcRole(
  roleBitmask: number,
  role: keyof typeof NPC_ROLE_BITS,
): boolean {
  return (roleBitmask & (1 << NPC_ROLE_BITS[role])) !== 0;
}

/**
 * Get all role display names for an NPC based on their bitmask.
 */
export function getNpcRoles(roleBitmask: number): string[] {
  const roles: string[] = [];

  for (const [role, bitPosition] of Object.entries(NPC_ROLE_BITS)) {
    if ((roleBitmask & (1 << bitPosition)) !== 0) {
      roles.push(MAP_ROLE_NAMES[role as keyof typeof NPC_ROLE_BITS].label);
    }
  }

  return roles;
}
