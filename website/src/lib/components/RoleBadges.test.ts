import { parse } from "node-html-parser";
import { render } from "svelte/server";
import { expect, test } from "vitest";
import { normalizeRoles, ROLE_CONFIG, ROLE_RULES } from "#lib/utils/roles.ts";
import RoleBadges from "./RoleBadges.svelte";

test.each(ROLE_CONFIG)(
  "renders $label in lists and links only documented services",
  ({ key, label }) => {
    const roles = normalizeRoles({ [key]: true });
    for (const linked of [false, true]) {
      const { body } = render(RoleBadges, { props: { roles, linked } });
      const root = parse(body);
      expect(root.text.trim()).toBe(label);
      expect(root.querySelectorAll("svg")).toHaveLength(1);
      expect(root.querySelector("a")?.getAttribute("href")).toBe(
        linked ? ROLE_RULES[key]?.href : undefined,
      );
    }
  },
);
