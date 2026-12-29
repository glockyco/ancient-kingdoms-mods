import { createContext } from "svelte";
import type { MechanicsSection } from "#lib/data/mechanics-sections.ts";

/** Finds a section of the surrounding mechanics page in its contents. */
export const [getMechanicsSection, setMechanicsSection] =
  createContext<(id: string) => MechanicsSection>();
