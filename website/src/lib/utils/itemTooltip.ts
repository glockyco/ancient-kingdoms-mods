const TOOLTIP_TITLE_PATTERN =
  /^<b><span style="color:\s*(#[0-9A-Fa-f]{6})"><span style="font-size:\s*14px">[^<]*<\/span><br><\/span><\/b>\n?/;

export interface ParsedItemTooltip {
  titleColor: string;
  tooltipHtml: string;
}

// The tooltip always has a dark surface. Preserve the exported quality
// color on the frame and adjust text only where the original is too dim.
const readableInk: ReadonlyMap<string, string> = new Map([
  ["#0070dd", "#409cff"],
  ["#676a75", "#9599a6"],
  ["#a335ee", "#c278ff"],
  ["#a855f7", "#b76cff"],
  ["red", "#ff6060"],
]);

export function parseItemTooltip(
  tooltipHtml: string | null,
): ParsedItemTooltip {
  if (!tooltipHtml) {
    return { titleColor: "#d8d8d8", tooltipHtml: "" };
  }

  const titleMatch = TOOLTIP_TITLE_PATTERN.exec(tooltipHtml);
  return {
    titleColor: titleMatch?.[1] ?? "#d8d8d8",
    tooltipHtml: tooltipHtml.replace(
      /(<span style="color:\s*)(#[0-9a-f]{6}|red)(?=")/gi,
      (match, prefix: string, ink: string) => {
        const replacement = readableInk.get(ink.toLowerCase());
        return replacement ? prefix + replacement : match;
      },
    ),
  };
}
