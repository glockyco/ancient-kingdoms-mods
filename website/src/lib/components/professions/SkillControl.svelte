<script lang="ts">
  let {
    id,
    label,
    value = $bindable(),
    max = 100,
    step = 1,
  }: {
    id: string;
    label: string;
    value: number;
    max?: number;
    step?: number;
  } = $props();
</script>

<label for={id} class="block space-y-2 text-sm">
  <span class="flex items-center justify-between gap-2">
    {label}<strong class="tabular-nums text-base">{value}%</strong>
  </span>
  <input
    {id}
    type="range"
    min="0"
    {max}
    {step}
    bind:value
    aria-valuetext={value + "%"}
    class="js-only h-11 w-full accent-amber-600 dark:accent-amber-400"
  />
</label>
