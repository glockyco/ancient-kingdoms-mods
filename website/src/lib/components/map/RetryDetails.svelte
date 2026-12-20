<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.ts";
  const { message, retry }: { message: string; retry: () => void } = $props();
</script>

<div class="space-y-2 py-2">
  <p role="alert" class="text-sm">{message}</p>
  <Button onclick={retry}>Retry</Button>
</div>
