<script lang="ts">
  import type { Snippet } from "svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  let { name, children }: { name: string; children: Snippet } = $props();
</script>

<div class="container mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: name },
    ]}
  />
  <div class="mt-4 flex flex-col gap-6 lg:gap-8">
    {@render children()}
  </div>
</div>
