import { describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { DB_SOURCE_PATH } from "#lib/constants/constants.ts";
import type { AcquisitionQuery, AcquisitionRequest } from "./types";
import { queryAcquisitionRows } from "./queries";
import { assembleAcquisitionModel } from "./assemble";
import { publicAcquisitionFingerprint } from "./fingerprint";
import {
  projectDefinitionInspection,
  projectItemSeasons,
  projectItemSources,
  projectMethodSeasons,
} from "./projections";
import { SEASONS } from "../data/seasonal-events";
import { itemSourcesFromModel } from "../server/item-sources";
import { itemSourceSummariesFromModel } from "../server/item-source-summary";
import { itemDescription } from "../server/meta-description";
import type { Item } from "../queries/items";

describe("canonical model over the built database", () => {
  it("keeps every visible pack definition consistent with vendor and recipe deliveries", async () => {
    const db = new Database(DB_SOURCE_PATH, { readonly: true });
    try {
      const ids = db
        .prepare<[], { id: string }>(
          "SELECT id FROM items WHERE item_type='pack'",
        )
        .all()
        .map((row) => row.id);
      expect(ids).toContain("pack_100_arrows");
      const execute: AcquisitionQuery = async (sql, params) =>
        db.prepare<unknown[], Record<string, unknown>>(sql).all(...params);
      const model = assembleAcquisitionModel(
        await queryAcquisitionRows(execute, { kind: "items", itemIds: ids }),
      );
      const delivery = db.prepare<
        [string, string],
        {
          item_id: string;
          amount_min: number;
          amount_max: number;
          batch: number;
          method: string;
        }
      >(`
        SELECT o.item_id, o.amount_min, o.amount_max, 1 AS batch, 'vendor' AS method
        FROM acquisition_vendor_details v JOIN acquisition_outputs o ON o.method_id=v.id
        WHERE v.offered_item_id=? AND o.withheld=0
        UNION ALL
        SELECT o.item_id, o.amount_min, o.amount_max, r.result_amount, 'recipe'
        FROM acquisition_recipe_details r JOIN acquisition_outputs o ON o.method_id=r.id
        WHERE r.declared_result_item_id=? AND o.withheld=0
      `);
      for (const id of ids) {
        const { fixedContents } = projectDefinitionInspection(model, id);
        expect(fixedContents, id).toHaveLength(1);
        const [content] = fixedContents;
        if (content.withheld) continue;
        if (content.amount.kind !== "exact")
          throw new Error("Missing fixed pack quantity for " + id);
        const outputs = delivery.all(id, id);
        if (id === "pack_100_arrows") {
          expect(content).toMatchObject({
            itemId: "arrow",
            amount: { value: 100 },
          });
          expect(new Set(outputs.map((row) => row.method))).toEqual(
            new Set(["recipe", "vendor"]),
          );
        }
        for (const row of outputs) {
          const expected = content.amount.value * row.batch;
          expect(row, id).toMatchObject({
            item_id: content.itemId,
            amount_min: expected,
            amount_max: expected,
          });
        }
      }
    } finally {
      db.close();
    }
  });

  it("projects market-only and shelf lots with their actual prices and chances", async () => {
    const db = new Database(DB_SOURCE_PATH, { readonly: true });
    try {
      const execute: AcquisitionQuery = async (sql, params) =>
        db.prepare<unknown[], Record<string, unknown>>(sql).all(...params);
      const model = assembleAcquisitionModel(
        await queryAcquisitionRows(execute, {
          kind: "items",
          itemIds: ["ferrymans_knot", "minor_potion_of_healing"],
        }),
      );
      const [knot] = itemSourcesFromModel(model, "ferrymans_knot").market;
      expect(knot).toMatchObject({
        listKind: "market_finds",
        quantity: { min: 1, max: 1 },
        price: { min: 7200, max: 18000 },
        stallIds: Array.from({ length: 8 }, (_, i) => `market_stall_${i}`),
        zones: [{ zone_id: "crescent_coast", zone_name: "Crescent Coast" }],
        assumptions: { expectedStaffedStalls: 6.5, timing: "no_purchases" },
      });
      const p =
        Array.from(
          { length: 121 },
          (_, i) => 1 - Math.exp(-(180 + i) / 35100),
        ).reduce((a, b) => a + b, 0) / 121;
      expect(knot.stockChance).toBeCloseTo((p * 0.25) / 20, 12);
      expect(knot.expectedMarketHours).toBeCloseTo(
        1 / (knot.stockChance * 15 * 6.5),
      );
      expect(itemSourceSummariesFromModel(model, ["ferrymans_knot"])).toEqual([
        expect.objectContaining({ type: "market", name: "Milldenn Market" }),
      ]);

      const sources = itemSourcesFromModel(model, "minor_potion_of_healing");
      const [potion] = sources.market;
      expect(potion).toMatchObject({
        listId: "potions",
        quantity: { min: 1, max: 4 },
        price: { min: 20, max: 200 },
      });
      // A restock usually holds a potion lot: the chance per restock far exceeds the weight share.
      expect(potion.stockChance).toBeGreaterThan(13 / 100 / 27);
      expect(potion.stockChance).toBeLessThan(1 / 27);
      expect(
        itemDescription({ item_type: "potion" } as Item, { sources }),
      ).toContain("Sold at Milldenn Market.");
    } finally {
      db.close();
    }
  });

  it("projects every exported skill with its native learning range and distinct NPC casters", async () => {
    const db = new Database(DB_SOURCE_PATH, { readonly: true });
    try {
      const skills = db
        .prepare<
          [],
          {
            id: string;
            max_level: number;
            learn_default: number;
            player_classes: string | null;
          }
        >("SELECT id,max_level,learn_default,player_classes FROM skills")
        .all();
      expect(skills.length).toBeGreaterThan(0);
      const request: AcquisitionRequest = {
        kind: "requirements",
        entities: skills.map((skill) => ({ kind: "skill", id: skill.id })),
      };
      const execute: AcquisitionQuery = async (sql, params) =>
        db.prepare<unknown[], Record<string, unknown>>(sql).all(...params);
      const model = assembleAcquisitionModel(
        await queryAcquisitionRows(execute, request),
      );
      for (const skill of skills) {
        const playerClasses = JSON.parse(skill.player_classes ?? "[]");
        const firstLearningRank = skill.learn_default ? 2 : 1;
        expect(model.requirements.has(`skill:${skill.id}`)).toBe(
          playerClasses.length > 0 && firstLearningRank <= skill.max_level,
        );
      }
      expect(publicAcquisitionFingerprint(model, request)).toMatchObject({
        entities: expect.arrayContaining([
          expect.objectContaining({
            entity: { kind: "skill", id: "npc_attack" },
            learning: null,
            npcCasters: expect.any(Array),
          }),
        ]),
      });
      const expectedCasters = db
        .prepare<[string], { count: number }>(
          "SELECT count(DISTINCT npc_id) AS count FROM npc_skills WHERE skill_id=?",
        )
        .get("npc_attack")!;
      expect(expectedCasters.count).toBeGreaterThan(0);
      expect(
        new Set(
          model.rows.facts.npc_skills
            .filter((row) => row.skill_id === "npc_attack")
            .map((row) => row.npc_id),
        ).size,
      ).toBe(expectedCasters.count);
    } finally {
      db.close();
    }
  });

  it("reads method and item seasons from the published season data", async () => {
    const db = new Database(DB_SOURCE_PATH, { readonly: true });
    try {
      const seasonIds = db
        .prepare<[], { id: string }>("SELECT id FROM seasons ORDER BY ordinal")
        .all()
        .map((row) => row.id);
      expect(seasonIds).toEqual(Object.keys(SEASONS));
      const execute: AcquisitionQuery = async (sql, params) =>
        db.prepare<unknown[], Record<string, unknown>>(sql).all(...params);
      const items = [
        "spook_token",
        "pack_3_festival_token",
        "winter_festival_coin",
        "pack_10_skyflares",
        "bread",
      ];
      const model = assembleAcquisitionModel(
        await queryAcquisitionRows(execute, { kind: "items", itemIds: items }),
      );
      const awards = (itemId: string) =>
        projectItemSources(model, itemId).methods;

      const drops = awards("spook_token");
      expect(drops.length).toBeGreaterThan(0);
      for (const method of drops)
        expect(projectMethodSeasons(model, method)).toEqual(["halloween"]);

      const rewards = awards("pack_3_festival_token");
      expect(rewards.map((method) => method.kind)).toEqual(
        rewards.map(() => "quest_complete"),
      );
      for (const method of rewards)
        expect(projectMethodSeasons(model, method)).toEqual(["christmas"]);
      const atGrimnir = rewards.find((method) =>
        method.providers.some(
          (provider) => provider.ref.id === "grimnir_stonehammer",
        ),
      )!;
      expect(
        atGrimnir.requirements.some((root) =>
          JSON.stringify(root.expression).includes("season_active"),
        ),
      ).toBe(false);

      expect(projectItemSeasons(model, "winter_festival_coin")).toEqual([
        "christmas",
      ]);
      expect(projectItemSeasons(model, "pack_10_skyflares")).toEqual([
        "halloween",
        "christmas",
      ]);
      expect(projectItemSeasons(model, "bread")).toEqual([]);
    } finally {
      db.close();
    }
  });
});
