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

<dl class="grid grid-cols-2 gap-3" aria-live="polite" aria-atomic="true">
  <div>
    <dt class="text-sm text-muted-foreground">{label}</dt>
    <dd
      class="mt-1 text-2xl font-semibold tabular-nums text-amber-800 md:text-3xl dark:text-amber-300"
    >
      {value}
    </dd>
  </div>
  <div>
    <dt class="text-sm text-muted-foreground">{secondaryLabel}</dt>
    <dd class="mt-1 text-2xl font-semibold tabular-nums md:text-3xl">
      {secondaryValue}
    </dd>
  </div>
</dl>
