<script lang="ts">
  import type { QuestChainGraph } from "#lib/types/quests.ts";
  import QuestTypeIcon from "./QuestTypeIcon.svelte";

  interface Props {
    graph: QuestChainGraph;
  }

  let { graph }: Props = $props();

  // Layout constants (must match server-side)
  const NODE_WIDTH = 180;
  const NODE_HEIGHT = 36;

  // Scroll container reference
  let scrollContainer: HTMLDivElement | undefined = $state();

  // Find current node for auto-scroll
  const currentNode = $derived(graph.nodes.find((n) => n.isCurrent));

  // A collapsed chain has no width until the player opens it.
  let containerWidth = $state(0);
  $effect(() => {
    if (scrollContainer && currentNode && containerWidth) {
      const nodeCenter = currentNode.x + NODE_WIDTH / 2;
      const scrollTarget = nodeCenter - containerWidth / 2;
      scrollContainer.scrollLeft = Math.max(0, scrollTarget);
    }
  });

  // Drag-to-scroll state
  let isDragging = $state(false);
  let hasDragged = $state(false);
  let startX = $state(0);
  let scrollLeftStart = $state(0);
  let lastX = $state(0);
  let lastTime = $state(0);
  let velocity = $state(0);
  let animationId: number | null = null;
  const DRAG_THRESHOLD = 5;
  const FRICTION = 0.95;
  const MIN_VELOCITY = 0.5;

  function handleMouseDown(e: MouseEvent) {
    if (!scrollContainer) return;
    // Stop any ongoing momentum animation
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    isDragging = true;
    hasDragged = false;
    startX = e.pageX - scrollContainer.offsetLeft;
    lastX = startX;
    lastTime = Date.now();
    scrollLeftStart = scrollContainer.scrollLeft;
    velocity = 0;
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging || !scrollContainer) return;
    e.preventDefault();
    const x = e.pageX - scrollContainer.offsetLeft;
    const walk = x - startX;
    if (Math.abs(walk) > DRAG_THRESHOLD) {
      hasDragged = true;
    }
    scrollContainer.scrollLeft = scrollLeftStart - walk;

    // Calculate velocity
    const now = Date.now();
    const dt = now - lastTime;
    if (dt > 0) {
      velocity = (lastX - x) / dt;
    }
    lastX = x;
    lastTime = now;
  }

  function handleMouseUp() {
    if (!isDragging) return;
    isDragging = false;
    // Start momentum animation if there's velocity
    if (Math.abs(velocity) > 0.1 && hasDragged) {
      animateMomentum();
    }
  }

  function handleMouseLeave() {
    if (!isDragging) return;
    isDragging = false;
    if (Math.abs(velocity) > 0.1 && hasDragged) {
      animateMomentum();
    }
  }

  function animateMomentum() {
    if (!scrollContainer) return;
    // Scale velocity for smoother feel
    let momentumVelocity = velocity * 15;

    function step() {
      if (!scrollContainer || Math.abs(momentumVelocity) < MIN_VELOCITY) {
        animationId = null;
        return;
      }
      scrollContainer.scrollLeft += momentumVelocity;
      momentumVelocity *= FRICTION;
      animationId = requestAnimationFrame(step);
    }
    animationId = requestAnimationFrame(step);
  }

  function handleClick(e: MouseEvent) {
    if (hasDragged && e.detail !== 0) {
      e.preventDefault();
      e.stopPropagation();
      hasDragged = false;
    }
  }

  // Create a map of node positions for edge drawing
  const nodePositions = $derived(
    new Map(graph.nodes.map((n) => [n.id, { x: n.x, y: n.y }])),
  );

  // Generate SVG path for an edge (bezier curve)
  function getEdgePath(fromId: string, toId: string): string {
    const from = nodePositions.get(fromId);
    const to = nodePositions.get(toId);
    if (!from || !to) return "";

    const startX = from.x + NODE_WIDTH;
    const startY = from.y + NODE_HEIGHT / 2;
    const endX = to.x;
    const endY = to.y + NODE_HEIGHT / 2;
    const midX = (startX + endX) / 2;

    return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
  }
</script>

<!-- The scroll region needs focus for arrow keys and pointer events for dragging. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  bind:this={scrollContainer}
  bind:clientWidth={containerWidth}
  class="overflow-x-auto scrollbar-thin select-none"
  class:cursor-grab={!isDragging}
  class:cursor-grabbing={isDragging}
  onmousedown={handleMouseDown}
  onmousemove={handleMouseMove}
  onmouseup={handleMouseUp}
  onmouseleave={handleMouseLeave}
  onclickcapture={handleClick}
  role="region"
  aria-label="Quest chain graph"
  tabindex="0"
  onkeydown={(e) => {
    if (!scrollContainer) return;
    const scrollAmount = 50;
    if (e.key === "ArrowLeft") scrollContainer.scrollLeft -= scrollAmount;
    if (e.key === "ArrowRight") scrollContainer.scrollLeft += scrollAmount;
  }}
>
  <svg
    width={graph.width}
    height={graph.height}
    viewBox="0 0 {graph.width} {graph.height}"
    class="min-w-full"
  >
    <!-- Edges -->
    {#each graph.edges as edge (edge.fromId + "-" + edge.toId)}
      <path
        d={getEdgePath(edge.fromId, edge.toId)}
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        class="text-border"
      />
      <!-- Arrow head -->
      {@const to = nodePositions.get(edge.toId)}
      {#if to}
        <polygon
          points="{to.x - 6},{to.y + NODE_HEIGHT / 2 - 4} {to.x},{to.y +
            NODE_HEIGHT / 2} {to.x - 6},{to.y + NODE_HEIGHT / 2 + 4}"
          fill="currentColor"
          class="text-border"
        />
      {/if}
    {/each}

    <!-- Nodes -->
    {#each graph.nodes as node (node.id)}
      <g>
        <!-- Node background -->
        <rect
          x={node.x}
          y={node.y}
          width={NODE_WIDTH}
          height={NODE_HEIGHT}
          rx="6"
          class={node.isCurrent
            ? "fill-primary/20 stroke-primary stroke-2"
            : "fill-muted/50 stroke-border"}
        />
        <foreignObject
          x={node.x}
          y={node.y}
          width={NODE_WIDTH}
          height={NODE_HEIGHT}
        >
          <a
            href="/quests/{node.id}"
            title={node.name}
            aria-current={node.isCurrent ? "page" : undefined}
            class="flex h-full items-center gap-1 rounded-md px-2 text-sm text-foreground hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-visible"
            class:font-medium={node.isCurrent}
          >
            <QuestTypeIcon type={node.display_type} />
            <span class="truncate">{node.name}</span>
          </a>
        </foreignObject>
      </g>
    {/each}
  </svg>
</div>

<style>
  .scrollbar-thin::-webkit-scrollbar {
    height: 6px;
  }

  .scrollbar-thin::-webkit-scrollbar-track {
    background: transparent;
  }

  .scrollbar-thin::-webkit-scrollbar-thumb {
    background: var(--border);
    border-radius: 3px;
  }
</style>
