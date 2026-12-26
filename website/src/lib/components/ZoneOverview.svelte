<script lang="ts">
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import type {
    ZoneConnection,
    ZoneMonster,
    ZonePicture,
  } from "#lib/types/zones.ts";
  import { formatRange } from "#lib/utils/format.ts";
  import Crown from "@lucide/svelte/icons/crown";

  interface Props {
    zoneName: string;
    picture: ZonePicture | null;
    /** Bosses first, then elites. */
    monsters: readonly ZoneMonster[];
    connections: readonly ZoneConnection[];
    /** The page's other sections, with how many entries each holds. */
    sections: readonly {
      readonly id: string;
      readonly title: string;
      readonly count: number;
      /** A list on another page, in place of a section of this one. */
      readonly href?: string;
    }[];
  }

  let { zoneName, picture, monsters, connections, sections }: Props = $props();

  // Nine places fill three rows. With more monsters, the last one links to the rest.
  const shown = $derived(monsters.length > 9 ? monsters.slice(0, 8) : monsters);
  const portrait = $derived(
    monsters.length <= 2 ? 72 : monsters.length <= 6 ? 52 : 44,
  );

  /** Opens a folded section, such as the quest offers, before the link jumps to it. */
  function openSection(id: string) {
    const target = document.getElementById(id);
    if (target instanceof HTMLDetailsElement) target.open = true;
  }

  function levelText(entry: {
    level_min: number | null;
    level_max: number | null;
  }): string | null {
    if (entry.level_min === null || entry.level_max === null) return null;
    return entry.level_min === entry.level_max
      ? `Lv. ${entry.level_min}`
      : `Lv. ${formatRange(entry.level_min, entry.level_max)}`;
  }
</script>

<div
  class={[
    "grid overflow-hidden rounded-xl border bg-card",
    picture && "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]",
  ]}
>
  {#if picture}
    <img
      src="/{picture.public_path}"
      alt="{zoneName} in the game"
      width={picture.width}
      height={picture.height}
      class="aspect-video h-full w-full object-cover"
    />
  {/if}
  <div class="flex min-w-0 flex-col">
    {#if shown.length}
      <ul
        class={[
          "my-auto grid gap-x-3 gap-y-4 p-4",
          monsters.length > 1 && "grid-cols-2 sm:grid-cols-3",
        ]}
        aria-label="Bosses and elites"
      >
        {#each shown as monster (monster.id)}
          <li>
            <a
              href="/monsters/{monster.id}"
              class="group flex items-start gap-2.5"
            >
              <EntityIcon
                src={monster.visual_public_path
                  ? `/${monster.visual_public_path}`
                  : null}
                alt=""
                fallback={Crown}
                size={portrait}
              />
              <!-- A name taller than the portrait grows downward, so a row's portraits stay level. -->
              <span
                class="flex min-w-0 flex-col justify-center text-sm leading-tight"
                style:min-height="{portrait}px"
              >
                <span
                  class="block font-medium text-pretty group-hover:underline sm:text-base sm:leading-tight"
                >
                  {monster.name}
                </span>
                <span
                  class="mt-0.5 block whitespace-nowrap text-muted-foreground"
                >
                  {monster.is_boss ? "Boss" : "Elite"}, {levelText(monster)}
                </span>
              </span>
            </a>
          </li>
        {/each}
        {#if monsters.length > shown.length}
          <li class="flex items-center" style:height="{portrait}px">
            <a
              href={monsters[shown.length].is_boss ? "#bosses" : "#elites"}
              class="reference-link text-sm"
            >
              +{monsters.length - shown.length} more
            </a>
          </li>
        {/if}
      </ul>
    {/if}
    {#if connections.length || sections.length}
      <dl
        class={[
          "grid gap-x-4 gap-y-2 p-4 text-sm sm:grid-cols-[auto_minmax(0,1fr)]",
          shown.length ? "border-t" : "my-auto",
        ]}
      >
        {#if connections.length}
          <dt class="text-muted-foreground">Leads To</dt>
          <dd class="flex flex-wrap gap-x-4 gap-y-1.5">
            {#each connections as zone (zone.id)}
              {@const level = levelText(zone)}
              <span class="inline-flex gap-1 whitespace-nowrap">
                <a href="/zones/{zone.id}" class="reference-link">
                  {zone.name}
                </a>
                {#if level}
                  <span class="text-muted-foreground">{level}</span>
                {/if}
              </span>
            {/each}
          </dd>
        {/if}
        {#if sections.length}
          <dt class="text-muted-foreground">Also Here</dt>
          <dd class="flex flex-wrap gap-x-4 gap-y-1.5">
            {#each sections as section (section.id)}
              <span class="whitespace-nowrap">
                <a
                  href={section.href ?? `#${section.id}`}
                  onclick={() => openSection(section.id)}
                  class="reference-link"
                >
                  {section.title}
                </a>
                <span class="tabular-nums text-muted-foreground">
                  {section.count}
                </span>
              </span>
            {/each}
          </dd>
        {/if}
      </dl>
    {/if}
  </div>
</div>
