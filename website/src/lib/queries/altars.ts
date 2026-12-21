import type {
  AcquisitionModel,
  AcquisitionRequest,
  AcquisitionQuery,
} from "#lib/acquisition/types.ts";
import { contextualMonsterDrops } from "./monster-drops.ts";
import { distinctSubzoneName } from "#lib/utils/format.ts";
import type {
  AltarBoss,
  AltarBossDrop,
  AltarInfo,
  AltarListView,
  AltarReward,
  AltarWave,
} from "#lib/types/altars.ts";

function decodeWaves(value: unknown): AltarWave[] {
  if (!value) return [];
  if (typeof value !== "string") throw new Error("Invalid altar waves");
  const waves = JSON.parse(value);
  if (
    !Array.isArray(waves) ||
    !waves.every((wave) => Array.isArray(wave?.monsters))
  )
    throw new Error("Invalid altar wave list");
  return waves;
}

interface AltarRaw {
  id: string;
  name: string;
  type: string;
  zoneId: string;
  zoneName: string;
  minLevelRequired: number;
  totalWaves: number;
  usesVeteranScaling: number;
  waves: string | null;
}

export async function readAltars(
  query: AcquisitionQuery,
): Promise<AltarListView[]> {
  const altarsRaw = (await query(
    `
      SELECT
        a.id,
        a.name,
        a.type,
        a.zone_id as zoneId,
        z.name as zoneName,
        a.min_level_required as minLevelRequired,
        a.total_waves as totalWaves,
        a.uses_veteran_scaling as usesVeteranScaling,
        a.waves
      FROM altars a
      JOIN zones z ON z.id = a.zone_id
      ORDER BY a.min_level_required, a.name
    `,
    [],
  )) as readonly (AltarRaw & Record<string, unknown>)[];
  return altarsRaw.map((raw) => {
    const waves = decodeWaves(raw.waves);
    // Count total enemies across all waves
    let totalEnemies = 0;
    for (const wave of waves) {
      totalEnemies += wave.monsters.length;
    }

    // Get bosses/elites from final wave
    const bosses =
      waves.length > 0
        ? waves[waves.length - 1].monsters.filter(
            (m) => m.is_boss || m.is_elite,
          )
        : [];

    return {
      id: raw.id,
      name: raw.name,
      type: raw.type,
      zoneId: raw.zoneId,
      zoneName: raw.zoneName,
      minLevelRequired: raw.minLevelRequired,
      totalWaves: raw.totalWaves,
      usesVeteranScaling: Boolean(raw.usesVeteranScaling),
      totalEnemies,
      bossIds: bosses.map((b) => b.monster_id),
      bossNames: bosses.map((b) => b.monster_name),
    };
  });
}

export async function readAltar(
  query: AcquisitionQuery,
  loadModel: (request: AcquisitionRequest) => Promise<AcquisitionModel>,
  id: string,
) {
  const [altarRaw] = await query(
    `
      SELECT
        a.*,
        z.name as zone_name,
        zt.name as sub_zone_name
      FROM altars a
      JOIN zones z ON z.id = a.zone_id
      LEFT JOIN zone_triggers zt ON zt.id = a.sub_zone_id
      WHERE a.id = ?
    `,
    [id],
  );
  if (!altarRaw) return null;
  const waves = decodeWaves(altarRaw.waves);
  const acquisition = await loadModel({
    kind: "providers",
    providers: [{ kind: "altars", id: id }],
  });
  const methods = [...acquisition.methodViews.values()].filter(
    (method) =>
      (method.kind !== "kill" || method.ruleId !== "lootless") &&
      (method.providers.some(
        (provider) => provider.ref.kind === "altars" && provider.ref.id === id,
      ) ||
        method.detail.altar_id === id),
  );

  const rewardTiers = ["common", "magic", "epic", "legendary"] as const;
  const itemIds = [
    altarRaw.required_activation_item_id,
    ...rewardTiers.map((tier) => altarRaw[`reward_${tier}_id`]),
  ].filter((value): value is string => typeof value === "string");
  const items = new Map<
    string,
    { quality: number; tooltip_html: string | null }
  >();
  if (itemIds.length) {
    const rows = await query(
      `SELECT id, quality, tooltip_html FROM items WHERE id IN (${itemIds.map(() => "?").join(",")})`,
      itemIds,
    );
    for (const row of rows)
      items.set(String(row.id), {
        quality: row.quality as number,
        tooltip_html: row.tooltip_html as string | null,
      });
  }
  const activation = items.get(altarRaw.required_activation_item_id as string);
  const activationItemTooltipHtml = activation?.tooltip_html ?? null;
  const activationItemQuality = activation?.quality ?? null;
  const rewards: AltarReward[] = [];

  // Extract boss monster IDs from final wave for drop rate lookup
  const bossMonsterDrops: Map<string, number> = new Map();
  const bosses: AltarBoss[] = [];

  if (waves.length > 0) {
    const finalWave = waves[waves.length - 1];
    // Include both bosses and elites - forgotten altars use elites as final wave bosses
    const bossIds = [
      ...new Set(
        finalWave.monsters
          .filter((m) => m.is_boss || m.is_fabled || m.is_elite)
          .map((m) => m.monster_id),
      ),
    ];

    for (const monsterId of bossIds) {
      // Get monster info including combat stats
      const [monsterInfo] = (await query(
        "SELECT name, health, damage, magic_damage FROM monsters WHERE id = ?",
        [monsterId],
      )) as readonly {
        name: string;
        health: number;
        damage: number;
        magic_damage: number;
      }[];
      const dropsRaw = await contextualMonsterDrops(
        query,
        methods.filter(
          (method) =>
            method.kind === "kill" &&
            method.detail.monster_id === monsterId &&
            method.detail.altar_id === id,
        ),
        acquisition,
      );
      const bossDrops: AltarBossDrop[] = [
        ...new Map(
          dropsRaw
            // The altar page lists no boss drops, only their icons.
            .filter(
              (drop) =>
                !drop.redacted &&
                !rewardTiers.some(
                  (tier) => altarRaw[`reward_${tier}_id`] === drop.item_id,
                ),
            )
            .map((drop) => [
              drop.item_id,
              {
                itemId: drop.item_id,
                itemName: drop.item_name,
                rate: drop.rate,
                quantity: 1,
                tooltipHtml: drop.tooltip_html,
              },
            ]),
        ).values(),
      ];
      for (const drop of dropsRaw) {
        if (drop.rate !== null) {
          const existing = bossMonsterDrops.get(drop.item_id);
          if (existing === undefined || drop.rate > existing)
            bossMonsterDrops.set(drop.item_id, drop.rate);
        }
      }

      if (monsterInfo) {
        bosses.push({
          monsterId,
          monsterName: monsterInfo.name,
          level: finalWave.monsters.find((m) => m.monster_id === monsterId)!
            .base_level,
          health: monsterInfo.health,
          damage: monsterInfo.damage,
          magicDamage: monsterInfo.magic_damage,
          drops: bossDrops,
        });
      }
    }
  }

  for (const tier of rewardTiers) {
    const itemId = altarRaw[`reward_${tier}_id`] as string | null;
    const itemName = altarRaw[`reward_${tier}_name`] as string | null;

    if (itemId && itemName) {
      const itemInfo = items.get(itemId);
      const dropRate = bossMonsterDrops.get(itemId) ?? null;

      rewards.push({
        tier,
        itemId,
        itemName,
        quality: itemInfo?.quality ?? 0,
        tooltipHtml: itemInfo?.tooltip_html ?? null,
        dropRate,
      });
    }
  }

  const [progression] = await query(
    "SELECT max_level FROM progression_rules WHERE id = 1",
    [],
  );
  if (typeof progression?.max_level !== "number")
    throw new Error("Missing progression_rules.max_level");
  const altar: AltarInfo = {
    id: altarRaw.id as string,
    magic_reward_threshold: altarRaw.magic_reward_threshold as number | null,
    epic_reward_threshold: altarRaw.epic_reward_threshold as number | null,
    legendary_reward_threshold: altarRaw.legendary_reward_threshold as
      number | null,
    name: altarRaw.name as string,
    type: altarRaw.type as string,
    zoneId: altarRaw.zone_id as string,
    zoneName: altarRaw.zone_name as string,
    subZoneId: altarRaw.sub_zone_id as string | null,
    subZoneName:
      distinctSubzoneName(
        altarRaw.zone_name as string,
        altarRaw.sub_zone_name as string | null,
      ) ?? null,
    positionX: altarRaw.position_x as number,
    positionY: altarRaw.position_y as number,
    positionZ: altarRaw.position_z as number,
    minLevelRequired: altarRaw.min_level_required as number,
    requiredActivationItemId: altarRaw.required_activation_item_id as
      string | null,
    requiredActivationItemName: altarRaw.required_activation_item_name as
      string | null,
    activationItemTooltipHtml,
    activationItemQuality,
    initEventMessage: altarRaw.init_event_message as string | null,
    radiusEvent: altarRaw.radius_event as number,
    usesVeteranScaling: Boolean(altarRaw.uses_veteran_scaling),
    totalWaves: altarRaw.total_waves as number,
    estimatedDurationSeconds: altarRaw.estimated_duration_seconds as number,
  };

  return { altar, waves, bosses, rewards, maxLevel: progression.max_level };
}
