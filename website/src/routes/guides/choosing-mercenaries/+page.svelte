<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import SceneBanner from "#lib/components/SceneBanner.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { PULL_STEPS } from "#lib/data/choosing-mercenaries.ts";

  let { data } = $props();
</script>

<Seo
  title="Choosing Mercenaries - Ancient Kingdoms"
  description="Which mercenaries to bring for your class in Ancient Kingdoms, what each one adds to the party, which stats its gear needs, and how to pull with them."
  path="/guides/choosing-mercenaries"
/>
<div class="container mx-auto max-w-4xl px-4 py-8 sm:px-8">
  <Breadcrumb
    items={[{ label: "Home", href: "/" }, { label: "Choosing Mercenaries" }]}
  />
  <header class="page-heading">
    <h1 class="text-3xl font-bold">Choosing Mercenaries</h1>
    <p class="mt-2 max-w-prose text-muted-foreground">
      Which ones to bring, and what each one needs. For hiring, orders and
      resurrection, see
      <a href="/mercenaries" class="reference-link">Mercenaries</a>.
    </p>
  </header>

  <div class="mt-6 space-y-8">
    <section
      id="endgame"
      aria-labelledby="endgame-title"
      class="scroll-mt-24 overflow-hidden rounded-xl border bg-card"
    >
      <SceneBanner
        id="endgame-title"
        title="The Endgame Party"
        eyebrow="Veteran levels"
        scene={data.scene}
        sceneY={45}
      />
      <ul class="grid grid-cols-5 gap-2 p-4 text-center sm:p-6">
        {#each data.endgame as merc (merc.id)}
          <li>
            <a
              href={merc.href}
              class="group flex flex-col items-center gap-2 text-sm font-medium sm:text-base"
            >
              <EntityIcon src={merc.icon} alt="" size={56} />
              <span class="reference-link">{merc.name}</span>
            </a>
          </li>
        {/each}
      </ul>
      <p class="px-4 pb-4 leading-relaxed sm:px-6 sm:pb-6">
        You are one of the five, and your mercenaries are the other four. This
        is the usual party since the Bard was added, and the last bosses of
        <a href="/zones/old_valorath" class="reference-link">Old Valorath</a>
        leave little room for anything else. If you play a Ranger, Rogue or Necromancer,
        bring a Warrior, Cleric and Druid, and choose between Bard and Wizard.
      </p>
    </section>

    <section id="first-four" class="scroll-mt-24">
      <h2 class="text-2xl font-bold">While You Level Up</h2>
      <p class="mt-2 max-w-prose text-muted-foreground">
        Before the endgame, you need someone who tanks and someone who heals.
        The rest is up to you. If you tank or heal yourself, skip that
        mercenary.
      </p>
      <ol class="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
        {#each data.firstFour as slot (slot.level)}
          <li
            class="grid grid-cols-[4.5rem_1fr] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[4.5rem_11rem_1fr_auto] sm:px-6"
          >
            <span class="text-sm text-muted-foreground">
              Level {slot.level}
            </span>
            <span class="font-medium">{slot.title}</span>
            <span class="col-start-2 text-sm sm:col-start-auto">
              {slot.text}
            </span>
            <span class="col-start-2 flex gap-2 sm:col-start-auto">
              {#each slot.mercs as merc (merc.id)}
                <a href={merc.href} title={merc.name}>
                  <EntityIcon src={merc.icon} alt={merc.name} size={36} />
                </a>
              {/each}
            </span>
          </li>
        {/each}
      </ol>
    </section>

    <section id="classes" class="scroll-mt-24">
      <h2 class="text-2xl font-bold">What Each One Adds</h2>
      <p class="mt-2 max-w-prose text-muted-foreground">
        All of them need good gear. Start with the Warrior, because the party
        depends on it. This guide doesn't cover the
        <a href="/mercenaries/paladin_mercenary" class="reference-link">
          Paladin Mercenary
        </a> yet. Its page shows what it does.
      </p>
      <ul class="mt-4 grid gap-4 md:grid-cols-2">
        {#each data.mercenaries as entry (entry.merc.id)}
          <li
            id={entry.merc.id}
            class="row-span-4 grid scroll-mt-24 grid-rows-subgrid gap-y-3 rounded-xl border bg-card p-4 sm:p-5"
          >
            <div class="flex items-center gap-3">
              <EntityIcon src={entry.merc.icon} alt="" size={48} />
              <div>
                <h3 class="text-lg font-semibold">
                  <a href={entry.page} class="reference-link">
                    {entry.merc.name}
                  </a>
                </h3>
                <p class="text-sm text-muted-foreground">{entry.role}</p>
              </div>
            </div>
            <p class="leading-relaxed">{entry.text}</p>
            <ul class="space-y-1 text-sm">
              {#each entry.skills as skill (skill.href)}
                <li>
                  <a
                    href={skill.href}
                    class="reference-link inline-flex min-h-8 items-center gap-2"
                  >
                    <EntityIcon src={skill.icon} alt="" size={24} />
                    {skill.name}
                  </a>
                </li>
              {/each}
            </ul>
            <p class="border-t pt-3 text-sm">
              <span class="font-medium">Gear</span>
              <span class="ml-2">{entry.gear}</span>
            </p>
          </li>
        {/each}
      </ul>
    </section>

    <section id="pulling" class="scroll-mt-24">
      <h2 class="text-2xl font-bold">Fight One Group at a Time</h2>
      <p class="mt-2 max-w-prose text-muted-foreground">
        Mercenaries that follow you into a room can wake every enemy in it.
      </p>
      <ol class="mt-4 max-w-prose list-decimal space-y-2 pl-5 leading-relaxed">
        {#each PULL_STEPS as step (step)}
          <li>{step}</li>
        {/each}
      </ol>
      <p class="mt-4">
        <a href="/mercenaries#commands" class="reference-link">
          All Mercenary Orders
        </a>
      </p>
    </section>
  </div>
</div>
