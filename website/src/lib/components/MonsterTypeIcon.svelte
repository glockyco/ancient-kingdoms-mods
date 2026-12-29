<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";

  interface Props {
    isBoss: boolean;
    isFabled: boolean;
    isElite: boolean;
    isHunt?: boolean;
    class?: string;
  }

  let {
    isBoss,
    isFabled,
    isElite,
    isHunt = false,
    class: className = "h-4 w-4",
  }: Props = $props();

  const [topic, label] = $derived<[Topic, string]>(
    isFabled
      ? ["fabled", "Fabled"]
      : isBoss
        ? ["boss", "Boss"]
        : isElite
          ? ["elite", "Elite"]
          : isHunt
            ? ["hunt", "Hunt"]
            : ["monster", "Regular"],
  );
</script>

<span class="inline-flex" title={label}>
  <span class="sr-only">
    {label}
  </span>
  <TopicIcon {topic} class={className} />
</span>
