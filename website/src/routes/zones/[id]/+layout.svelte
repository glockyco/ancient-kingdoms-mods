<script lang="ts">
  import { page } from "$app/state";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";

  let { data, children } = $props();

  const root = $derived(`/zones/${data.zone.id}`);
  const current = $derived(
    data.views.find(
      (view) => view.id && page.route.id?.endsWith(`/${view.id}`),
    ),
  );
  const levels = $derived(
    data.zone.level_min === null
      ? ""
      : data.zone.level_min === data.zone.level_max
        ? `, level ${data.zone.level_min}`
        : `, level ${data.zone.level_min} to ${data.zone.level_max}`,
  );
</script>

<div class="container mx-auto max-w-5xl px-4 py-8 sm:px-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Zones", href: "/zones" },
      ...(current
        ? [
            {
              label: data.zone.name,
              href: {
                route: "/zones/[id]" as const,
                params: { id: data.zone.id },
              },
            },
            { label: current.label },
          ]
        : [{ label: data.zone.name }]),
    ]}
  />
  <header class="banner mt-4 rounded-xl border">
    {#if data.picture}
      <img
        src="/{data.picture.public_path}"
        alt="{data.zone.name} in the game"
        width={data.picture.width}
        height={data.picture.height}
      />
    {/if}
    <div class="title">
      <p>{data.zone.is_dungeon ? "Dungeon" : "Overworld"}{levels}</p>
      <h1>{data.zone.name}</h1>
    </div>
  </header>
  {#if data.views.length > 1 || data.zone.has_map_bounds}
    <nav aria-label="{data.zone.name} pages" class="mt-5 border-b">
      <ul class="flex flex-wrap gap-x-6">
        {#each data.views as view (view.id)}
          {@const active = view.id === (current?.id ?? null)}
          <li>
            <a
              href={view.id ? `${root}/${view.id}` : root}
              data-sveltekit-noscroll
              aria-current={active ? "page" : undefined}
              class={[
                "tab",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              ]}
            >
              {view.label}
            </a>
          </li>
        {/each}
        {#if data.zone.has_map_bounds}
          <li>
            <a
              href={buildEntityUrl(data.zone.id, "zone")}
              class="tab border-transparent text-muted-foreground hover:text-foreground"
            >
              Map
            </a>
          </li>
        {/if}
      </ul>
    </nav>
  {/if}
  <div class="mt-8 space-y-10">{@render children()}</div>
</div>

<style>
  /* The title stays on a dark edge of the picture in both themes. */
  .banner {
    position: relative;
    height: 15rem;
    overflow: hidden;
    background: #05070f;
  }
  .banner img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .banner::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(transparent 30%, rgb(5 7 15 / 0.88));
  }
  .title {
    position: absolute;
    z-index: 1;
    right: 1.5rem;
    bottom: 1.1rem;
    left: 1.5rem;
    color: #fff;
    text-shadow: 0 2px 6px rgb(0 0 0 / 0.8);
  }
  p {
    font-weight: 500;
  }
  h1 {
    font-size: 2.25rem;
    font-weight: 700;
    line-height: 1.15;
  }
  .tab {
    display: inline-block;
    margin-bottom: -1px;
    padding: 0.5rem 0;
    border-bottom-width: 2px;
    font-weight: 500;
  }
  @media (max-width: 40rem) {
    .banner {
      height: 10rem;
    }
    .title {
      right: 1rem;
      left: 1rem;
    }
    h1 {
      font-size: 1.6rem;
    }
  }
</style>
