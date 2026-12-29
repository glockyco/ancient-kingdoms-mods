<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import Download from "@lucide/svelte/icons/download";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import Cta from "#lib/mods/Cta.svelte";

  let { data } = $props();

  const features = [
    {
      title: "Boss List",
      text: "Lists the bosses, elites, and fabled monsters in your zone and when they spawn. Click one to watch it.",
      image: "/mod-pictures/card-boss-list.webp",
      alt: "The boss list in Twilight Forest with monsters that are up, in combat and respawning.",
    },
    {
      title: "World Markers",
      text: "Marks dead monsters on their spawn points with a respawn timer, and points to living ones off screen.",
      image: "/mod-pictures/card-world-markers.webp",
      alt: "Gukavep's spawn point with a respawn timer, and arrows to Maltheris Vex and Spirit of the Forest.",
    },
    {
      title: "Boss Skills",
      text: "Shows the skill cooldowns of the monsters you're fighting, and when their next special can come.",
      image: "/mod-pictures/card-boss-skills.webp",
      alt: "Ancient Cyclops casting Earthshatter Slam while his other skills count down.",
    },
    {
      title: "Fights",
      text: "Shows each fighter's damage and healing in every fight, and what led to a death. Click a name in the game's combat meter or press F7 to open it.",
      image: "/mod-pictures/card-fights.webp",
      alt: "The Fights window during a boss fight, with the damage of four fighters and the skills of one of them.",
    },
    {
      title: "Skillbar Buffs",
      text: "Shows on your skillbar how long buffs and debuffs last, and reminds you of missing buffs, food and potions.",
      image: "/mod-pictures/card-skillbar-buffs.webp",
      alt: "Eight skill buttons: green frames with the time left, orange frames on buffs that are missing or about to end, and a blue frame on one that two mercenaries are missing.",
    },
    {
      title: "Bestiary",
      text: "Shows every monster's Bestiary page, with the chance of each drop and its respawn timer. A bar on each monster fills as you find its drops.",
      image: "/mod-pictures/card-bestiary.webp",
      alt: "Ancient Cyclops's Bestiary page with his drop chances, beside the list of monsters with a bar on each that fills as you find its drops.",
    },
    {
      title: "Skills Panel",
      text: "Shows a monster's skills beside its Bestiary page, with what each does, its cast time and cooldown.",
      image: "/mod-pictures/card-skills-panel.webp",
      alt: "Ancient Cyclops's Bestiary page with his Skills panel beside it, listing Earthshatter Slam, Strong Knockback and Grasping Roots.",
    },
    {
      title: "Map Pins",
      text: "Marks the bosses, elites, and fabled monsters in your zone on the map, with their respawn timers. Hover over a dungeon's entrance to see its bosses.",
      image: "/mod-pictures/card-map-pins.webp",
      alt: "The map of Crescent Coast with a pin for each monster and the Sunken Temple's bosses beside its entrance.",
    },
    {
      title: "Gathering",
      text: "Marks the herbs, ores, fish and Radiant Sparks you watch on the map and the minimap, and points to the nearest ready one.",
      image: "/mod-pictures/card-gathering.webp",
      alt: "The Gathering list with Violet's tooltip, beside the minimap.",
    },
    {
      title: "Professions",
      text: "Shows your profession levels without opening the Skills window.",
      image: "/mod-pictures/card-professions.webp",
      alt: "The Professions panel listing all 13 profession levels, beside the minimap's panel menu with Bosses, Fights, Gathering and Professions.",
    },
    {
      title: "Fatecharms",
      text: "Warns you on the target frame when killing a boss would use the Fatecharm in your main inventory.",
      image: "/mod-pictures/card-fatecharms.webp",
      alt: "The Catacombs Fatecharm beside Captain Aerendyl's level, with its tooltip.",
    },
    // Retake this picture with a level 50 Warrior in best-in-slot gear with Great augments.
    // Show only the equipment grid here, so that the marks stay readable.
    {
      title: "Augment Marks",
      text: "Marks each item that has an augment with the augment's icon.",
      image: "/mod-pictures/card-augment-marks.webp",
      alt: "A Warrior's equipment in Dreadguard armor, with an augment's icon on every piece.",
    },
    {
      title: "Tabs",
      text: "Drag a panel onto another to combine them into tabs, so they take up less of your screen. Drag a tab away to separate them.",
      image: "/mod-pictures/card-tabs.webp",
      alt: "Bosses, Gathering, Professions and Fights as tabs of one panel, with Bosses in front.",
    },
    {
      title: "Settings",
      text: "Switch each feature on or off and change how it looks. Press F8 to open the settings.",
      image: "/mod-pictures/card-settings.webp",
      alt: "The Boss list's settings, with its style, direction, tiers and levels.",
    },
  ];
</script>

<Seo
  title="Pocket Compendium - Ancient Kingdoms Mod"
  description="Pocket Compendium: quality-of-life features for Ancient Kingdoms, with boss timers, buff reminders, monster info, gathering helpers and more."
  path="/mods"
/>

<div class="container mx-auto max-w-5xl px-6 py-8 sm:px-8">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Mods" }]} />

  <!-- Three columns like the feature grid, so the picture lines up with its second and third. -->
  <header class="mt-6 grid items-center gap-x-6 gap-y-8 lg:grid-cols-3">
    <div class="space-y-6">
      <div class="space-y-3">
        <h1 class="text-3xl font-bold">Pocket Compendium</h1>
        <p class="text-lg text-muted-foreground">
          Version {data.version}<span class="mx-2" aria-hidden="true">·</span><a
            href="/mods/changelog"
            class="font-medium text-brand-gold hover:underline"
          >
            Changelog
          </a>
        </p>
        <p class="text-lg text-pretty text-muted-foreground">
          Quality-of-life features for Ancient Kingdoms: boss timers, buff
          reminders, monster info, gathering helpers and more.
        </p>
      </div>
      <div class="flex flex-wrap gap-3 lg:flex-col">
        <Cta
          href="/mods/PocketCompendium.dll"
          download
          class="w-full sm:w-auto lg:w-full"
        >
          <Download class="size-5" aria-hidden="true" />Download Pocket
          Compendium
        </Cta>
        <Cta
          href="/mods/install"
          variant="secondary"
          class="w-full sm:w-auto lg:w-full"
        >
          <TopicIcon topic="lore" class="size-5" />How to Install
        </Cta>
      </div>
    </div>
    <!-- The file's size, so the page keeps the picture's space while it loads. -->
    <img
      src="/mod-pictures/pocket-compendium-world.webp"
      alt="The boss list in Twilight Forest, a respawn timer on Gukavep's spawn point, and arrows to four monsters off screen."
      width="1585"
      height="880"
      class="w-full rounded-lg ring-1 ring-border lg:col-span-2"
    />
  </header>

  <section class="mt-20 space-y-6">
    <SectionHeading topic="notable">Features</SectionHeading>
    <ul class="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {#each features as feature (feature.title)}
        <li class="space-y-3">
          <img
            src={feature.image}
            alt={feature.alt}
            loading="lazy"
            width="1200"
            height="800"
            class="aspect-[3/2] w-full rounded-lg object-cover ring-1 ring-border"
          />
          <div class="space-y-1">
            <h3 class="font-semibold">{feature.title}</h3>
            <p class="text-sm text-pretty text-muted-foreground">
              {feature.text}
            </p>
          </div>
        </li>
      {/each}
    </ul>
  </section>

  <section
    class="mt-20 flex flex-col gap-6 rounded-xl border bg-card p-6 sm:p-8 md:flex-row md:items-center md:justify-between"
  >
    <div class="space-y-1">
      <SectionHeading topic="mod">Install</SectionHeading>
      <p class="text-pretty text-muted-foreground">
        The steps cover Windows, Mac with CrossOver, and Steam Deck or Linux.
      </p>
    </div>
    <Cta href="/mods/install" variant="secondary" class="w-full sm:w-auto">
      Open the Install Guide<ArrowRight class="size-5" aria-hidden="true" />
    </Cta>
  </section>
</div>
