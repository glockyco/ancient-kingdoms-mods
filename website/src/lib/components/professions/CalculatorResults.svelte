<script lang="ts">
  let {
    label,
    value,
    secondaryLabel,
    secondaryValue,
  }: {
    label: string;
    value: string;
    secondaryLabel: string;
    secondaryValue: string;
  } = $props();
</script>

<dl
  class="grid grid-cols-2 gap-x-3 gap-y-1"
  aria-live="polite"
  aria-atomic="true"
>
  <div class="row-span-2 grid grid-rows-subgrid">
    <dt class="text-sm text-muted-foreground">{label}</dt>
    <dd
      class="text-2xl font-semibold tabular-nums text-amber-800 md:text-3xl dark:text-amber-300"
    >
      {value}
    </dd>
  </div>
  <div class="row-span-2 grid grid-rows-subgrid">
    <dt class="text-sm text-muted-foreground">{secondaryLabel}</dt>
    <dd class="text-2xl font-semibold tabular-nums md:text-3xl">
      {secondaryValue}
    </dd>
  </div>
</dl>
