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
      The parties experienced players use. Other parties work too, as long as
      someone tanks and someone heals. For hiring, orders and resurrection, see
      <a href="/mercenaries" class="reference-link">Mercenaries</a>.
    </p>
  </header>

  <div class="mt-6 space-y-8">
    <section
      id="first-four"
      aria-labelledby="first-four-title"
      class="scroll-mt-24 overflow-hidden rounded-xl border bg-card"
    >
      <SceneBanner
        id="first-four-title"
        title="Your First Four"
        eyebrow="Level 10 to 40"
        scene={data.scene}
        sceneY={45}
      />
      <ol class="grid gap-4 p-4 sm:grid-cols-4 sm:p-5">
        {#each data.firstFour as slot (slot.level)}
          <li class="flex items-center gap-3 sm:flex-col sm:items-start">
            <EntityIcon src={slot.merc.icon} alt="" size={48} />
            <div>
              <p class="text-sm text-muted-foreground">Level {slot.level}</p>
              <a href={slot.merc.href} class="reference-link font-medium">
                {slot.merc.name}
              </a>
              <p class="mt-1 text-sm leading-relaxed">{slot.text}</p>
            </div>
          </li>
        {/each}
      </ol>
      <p class="border-t px-4 py-3 text-sm sm:px-5">
        If you tank or heal yourself, skip that mercenary and hire the next one.
      </p>
    </section>

    <section id="parties" class="scroll-mt-24">
      <h2 class="text-2xl font-bold">Four Mercenaries for Your Class</h2>
      <ul class="mt-4 grid gap-4 md:grid-cols-2">
        {#each data.parties as party (party.id)}
          <li class="rounded-xl border bg-card p-4 sm:p-5">
            <div class="flex items-center justify-between gap-3">
              <h3 class="font-semibold">{party.title}</h3>
              <span class="flex gap-1">
                {#each party.you as you (you.id)}
                  <EntityIcon src={you.icon} alt={you.name} size={24} />
                {/each}
              </span>
            </div>
            <ul class="mt-4 grid grid-cols-4 gap-2 text-center text-sm">
              {#each party.mercs as merc (merc.id)}
                <li>
                  <a
                    href={merc.href}
                    class="group flex flex-col items-center gap-1"
                  >
                    <EntityIcon src={merc.icon} alt="" size={48} />
                    <span class="reference-link">{merc.name}</span>
                  </a>
                </li>
              {/each}
            </ul>
            <p class="mt-4 text-sm leading-relaxed">{party.text}</p>
          </li>
        {/each}
      </ul>
      <p class="mt-4 max-w-prose leading-relaxed">
        For the last bosses of <a
          href="/zones/old_valorath"
          class="reference-link"
        >
          Old Valorath
        </a>, the party that has worked best is Warrior, Cleric, Druid, Bard and
        Wizard, with you as one of them.
      </p>
    </section>

    <section id="classes" class="scroll-mt-24">
      <h2 class="text-2xl font-bold">What Each One Adds</h2>
      <p class="mt-2 max-w-prose text-muted-foreground">
        Give every mercenary gear as good as your own, the Warrior and the
        healers first.
      </p>
      <ul class="mt-4 grid gap-4 md:grid-cols-2">
        {#each data.mercenaries as entry (entry.merc.id)}
          <li
            id={entry.merc.id}
            class="flex scroll-mt-24 flex-col rounded-xl border bg-card p-4 sm:p-5"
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
            <p class="mt-3 leading-relaxed">{entry.text}</p>
            <ul class="mt-3 mb-4 space-y-1 text-sm">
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
            <p class="mt-auto border-t pt-3 text-sm">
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
