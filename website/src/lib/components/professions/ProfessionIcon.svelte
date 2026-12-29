<script lang="ts" module>
  import type { Topic } from "#lib/icons/topics.ts";

  const PROFESSION_TOPICS: Record<string, Topic> = {
    adventuring: "adventurer",
    alchemy: "alchemy",
    cooking: "cooking",
    exploring: "explore",
    fishing: "fishing",
    herbalism: "gathering",
    hunter: "hunt",
    lore_keeping: "lore",
    mining: "mining",
    radiant_seeker: "spark",
    scroll_mastery: "scribing",
    slayer: "monster",
    treasure_hunter: "treasure",
  };

  export const professionTopic = (id: string): Topic =>
    PROFESSION_TOPICS[id] ?? "profession";
</script>

<!-- @component A profession's picture from the game on a tile in its topic's color. -->
<script lang="ts">
  import { TOPICS } from "#lib/icons/topics.ts";
  import type { Profession } from "#lib/queries/professions.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";

  let {
    profession,
  }: {
    profession: Pick<
      Profession,
      "id" | "icon_path" | "icon_width" | "icon_height"
    >;
  } = $props();

  const topic = $derived(professionTopic(profession.id));
  const src = $derived(
    profession.icon_path && profession.icon_width && profession.icon_height
      ? generatedImageAsset(profession.icon_path)
      : null,
  );
</script>

<div class="inline-flex shrink-0 rounded-lg p-2 {TOPICS[topic].badge}">
  <EntityIcon
    {src}
    alt=""
    size={32}
    bordered={false}
    fallback={topic}
    class={TOPICS[topic].tone}
  />
</div>
