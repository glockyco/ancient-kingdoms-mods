/**
 * Generate icon atlas from Lucide icons for deck.gl IconLayer.
 * Creates colored circle backgrounds with white icons overlaid.
 * Map markers use these glyphs, not game art.
 */

import {
  Sword,
  Crown,
  Shield,
  Star,
  Crosshair,
  User,
  CircleDot,
  Box,
  Shovel,
  Flame,
  Leaf,
  Pickaxe,
  Sparkles,
  Package,
  FlaskConical,
  Hammer,
  ChefHat,
  Scroll,
  Home,
  Store,
  Fish,
  TriangleAlert,
  Landmark,
  type IconNode,
} from "lucide";
import { markerRegistry, type MarkerId } from "./marker-registry";

// Icon size in the atlas (pixels)
const ICON_SIZE = 64;
// Padding between icon circle edge and atlas cell edge (prevents clipping)
const CIRCLE_PADDING = 2;

/** Convert RGB array to hex string */
function rgbToHex(rgb: readonly [number, number, number]): string {
  return `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

// Atlas entries use registry marker IDs for their background colors.
const ENTITY_ICONS: Record<
  string,
  { icon: IconNode; markerId: MarkerId; flipX?: boolean }
> = {
  // Sword flipped horizontally for better visual appearance
  monster: { icon: Sword, markerId: "creatures", flipX: true },
  boss: { icon: Crown, markerId: "bosses" },
  elite: { icon: Shield, markerId: "elites" },
  fabled: { icon: Star, markerId: "fabled" },
  hunt: { icon: Crosshair, markerId: "hunts" },
  npc: { icon: User, markerId: "npc" },
  notable_npc: { icon: Sparkles, markerId: "notableNpcs" },
  portal: { icon: CircleDot, markerId: "portals" },
  chest: { icon: Box, markerId: "chests" },
  altar: { icon: Flame, markerId: "altars" },
  trap: { icon: TriangleAlert, markerId: "traps" },
  gathering_plant: { icon: Leaf, markerId: "gatheringPlants" },
  gathering_mineral: { icon: Pickaxe, markerId: "gatheringMinerals" },
  gathering_spark: { icon: Sparkles, markerId: "gatheringSparks" },
  gathering_fish: { icon: Fish, markerId: "gatheringFishing" },
  gathering_other: { icon: Package, markerId: "gatheringOther" },
  alchemy_table: { icon: FlaskConical, markerId: "alchemyTables" },
  crafting_station: { icon: Hammer, markerId: "forges" },
  cooking_oven: { icon: ChefHat, markerId: "cookingOvens" },
  treasure: { icon: Shovel, markerId: "treasure" },
  scribing_table: { icon: Scroll, markerId: "scribingTables" },
  house: { icon: Home, markerId: "houses" },
  market_stall: { icon: Store, markerId: "market_stalls" },
  shrine: { icon: Landmark, markerId: "shrines" },
};

export type EntityIconType = keyof typeof ENTITY_ICONS;

/** The glyph the map draws inside a marker, and whether it is mirrored. */
export interface MarkerGlyph {
  icon: IconNode;
  flipX: boolean;
}

/** The glyph of one marker icon type, as the map's icon atlas draws it. */
export function markerGlyph(iconType: string): MarkerGlyph {
  const { icon, flipX = false } = ENTITY_ICONS[iconType];
  return { icon, flipX };
}

/**
 * Convert Lucide IconNode to SVG string.
 */
function iconNodeToSvg(iconNode: IconNode, color: string): string {
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">`;

  for (const [tag, attrs] of iconNode) {
    const attrStr = Object.entries(attrs || {})
      .map(([k, v]) => `${k}="${v}"`)
      .join(" ");
    svg += `<${tag} ${attrStr}/>`;
  }

  svg += "</svg>";
  return svg;
}

/**
 * Load an SVG string as an Image
 */
function loadSvgAsImage(svgString: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = "data:image/svg+xml," + encodeURIComponent(svgString);
  });
}

export interface IconAtlasResult {
  atlas: HTMLCanvasElement;
  mapping: Record<
    string,
    { x: number; y: number; width: number; height: number; mask: boolean }
  >;
}

/**
 * Create icon atlas canvas and mapping for deck.gl IconLayer.
 * Each icon is a colored circle with a white icon overlay.
 */
export async function createIconAtlas(): Promise<IconAtlasResult> {
  const entityTypes = Object.keys(ENTITY_ICONS);
  const atlasWidth = ICON_SIZE * entityTypes.length;
  const atlasHeight = ICON_SIZE;

  const canvas = document.createElement("canvas");
  canvas.width = atlasWidth;
  canvas.height = atlasHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not get canvas 2d context");
  }

  const mapping: IconAtlasResult["mapping"] = {};

  // Load all icon images first
  const iconImages = await Promise.all(
    entityTypes.map(async (entityType) => {
      const { icon } = ENTITY_ICONS[entityType];
      const svgString = iconNodeToSvg(icon, "#ffffff");
      return loadSvgAsImage(svgString);
    }),
  );

  // Draw each icon with colored circle background
  entityTypes.forEach((entityType, index) => {
    const { markerId, flipX } = ENTITY_ICONS[entityType];
    const bgColor = rgbToHex(markerRegistry[markerId].color);
    const img = iconImages[index];

    const x = index * ICON_SIZE;
    const y = 0;
    const centerX = x + ICON_SIZE / 2;
    const centerY = ICON_SIZE / 2;
    const radius = ICON_SIZE / 2 - CIRCLE_PADDING;

    // Draw colored circle background
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fillStyle = bgColor;
    ctx.fill();

    // Add dark outline for better definition
    ctx.strokeStyle = "rgba(0, 0, 0, 0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw white icon centered (scaled to fit inside circle)
    // Add dark drop shadow for visibility on bright backgrounds
    const iconSize = ICON_SIZE * 0.55;
    const iconOffset = (ICON_SIZE - iconSize) / 2;

    ctx.filter = "drop-shadow(0 0 1px black) drop-shadow(0 0 1px black)";
    if (flipX) {
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
      ctx.restore();
    } else {
      ctx.drawImage(img, x + iconOffset, y + iconOffset, iconSize, iconSize);
    }
    ctx.filter = "none";

    // Add to mapping
    mapping[entityType] = {
      x,
      y,
      width: ICON_SIZE,
      height: ICON_SIZE,
      mask: false,
    };
  });

  return { atlas: canvas, mapping };
}
