import { noteSystems } from "./install-systems";

/** A note inside a step for one system, such as "Mac with CrossOver". */
interface InstallNote {
  label: string;
  text: string;
}

type InstallBlock =
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "notes"; notes: InstallNote[] };

interface InstallStep {
  title: string;
  /** The step's paragraphs, lists and note lists, in the order the file gives them. */
  blocks: InstallBlock[];
}

export interface InstallGuide {
  steps: InstallStep[];
  /** Paragraphs after the last step that apply to the whole install. */
  closing: string[];
}

const NOTE = /^- ([^:]+): (.+)$/;

/**
 * Reads `mods/INSTALL.md`, the one source of the install steps: each `## ` heading is a step, plain
 * paragraphs are its text, and `- ` lines are a list. A list whose lines all start with a system's
 * name and a colon, such as `- Mac with CrossOver: text`, holds notes that only that system's
 * readers see. Paragraphs that follow a `---` line close the guide. The fixed MelonLoader zip's
 * README.txt is written from the same file.
 */
export function parseInstallGuide(markdown: string): InstallGuide {
  const steps: InstallStep[] = [];
  const closing: string[] = [];
  let closed = false;
  for (const raw of markdown.trim().split(/\n\s*\n/)) {
    const block = raw.trim();
    if (block === "---" || closed) {
      if (closed) closing.push(block.replace(/\n/g, " "));
      closed = true;
      continue;
    }
    if (block.startsWith("## ")) {
      steps.push({ title: block.slice(3).trim(), blocks: [] });
      continue;
    }
    const step = steps.at(-1);
    if (!step) throw new Error(`Install text before the first step: ${block}`);
    if (block.startsWith("- ")) step.blocks.push(listBlock(block));
    else step.blocks.push({ kind: "text", text: block.replace(/\n/g, " ") });
  }
  return { steps, closing };
}

function listBlock(block: string): InstallBlock {
  const lines = block.split("\n").map((line) => line.trim());
  const notes = lines.flatMap((line) => {
    const match = NOTE.exec(line);
    return match && noteSystems(match[1]).length > 0
      ? [{ label: match[1], text: match[2] }]
      : [];
  });
  if (notes.length === lines.length) return { kind: "notes", notes };
  // A system's note among plain items would show to every reader, so the file must keep them apart.
  if (notes.length > 0)
    throw new Error(`Install list mixes system notes and items: ${block}`);
  return {
    kind: "list",
    items: lines.map((line) => {
      if (!line.startsWith("- "))
        throw new Error(`Install list line without "- ": ${line}`);
      return line.slice(2);
    }),
  };
}
