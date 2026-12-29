/**
 * Generate icon atlas from the topics' symbols for deck.gl IconLayer.
 * Creates colored circle backgrounds with white icons overlaid.
 * Map markers use these glyphs, not game art.
 */

import type { IconNode } from "lucide";
import { TOPICS } from "#lib/icons/topics.ts";
import { markerRegistry } from "./marker-registry";

// Icon size in the atlas (pixels)
const ICON_SIZE = 64;
// Padding between icon circle edge and atlas cell edge (prevents clipping)
const CIRCLE_PADDING = 2;

/** Convert RGB array to hex string */
function rgbToHex(rgb: readonly [number, number, number]): string {
  return `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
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
  const markers = Object.values(markerRegistry);
  const atlasWidth = ICON_SIZE * markers.length;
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
    markers.map(({ topic }) =>
      loadSvgAsImage(iconNodeToSvg(TOPICS[topic].icon, "#ffffff")),
    ),
  );

  // Draw each icon with colored circle background
  markers.forEach(({ iconType, color }, index) => {
    const bgColor = rgbToHex(color);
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
    ctx.drawImage(img, x + iconOffset, y + iconOffset, iconSize, iconSize);
    ctx.filter = "none";

    // Add to mapping
    mapping[iconType] = {
      x,
      y,
      width: ICON_SIZE,
      height: ICON_SIZE,
      mask: false,
    };
  });

  return { atlas: canvas, mapping };
}
