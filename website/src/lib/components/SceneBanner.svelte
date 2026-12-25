<!-- @component
  A section title over a strip of a zone picture.
-->
<script lang="ts">
  interface Props {
    /** The id of the heading, for the section's aria-labelledby. */
    id: string;
    title: string;
    /** A short line above the title. */
    eyebrow?: string;
    scene: string;
    /** How far down the picture the strip shown is, in percent. */
    sceneY: number;
  }

  let { id, title, eyebrow, scene, sceneY }: Props = $props();
</script>

<div class="banner">
  <img
    src={scene}
    alt=""
    width="1280"
    height="720"
    class="scene"
    style:object-position="50% {sceneY}%"
  />
  <div class="text">
    {#if eyebrow}<p>{eyebrow}</p>{/if}
    <h2 {id}>{title}</h2>
  </div>
</div>

<style>
  /* The title stays on a dark edge of the scene in both themes. */
  .banner {
    position: relative;
    height: 8rem;
    overflow: hidden;
    background: #05070f;
    border-bottom: 1px solid var(--border);
  }
  .scene {
    position: absolute;
    top: 0;
    right: 0;
    width: 78%;
    height: 100%;
    object-fit: cover;
    mask-image: linear-gradient(90deg, transparent, #000 55%);
  }
  .banner::after {
    content: "";
    position: absolute;
    inset: 50% 0 0;
    background: linear-gradient(transparent, rgb(5 7 15 / 0.7));
  }
  .text {
    position: absolute;
    z-index: 1;
    right: 1.25rem;
    bottom: 0.9rem;
    left: 1.25rem;
    color: #fff;
    text-shadow: 0 2px 6px rgb(0 0 0 / 0.8);
  }
  p {
    font-size: 0.875rem;
    font-weight: 500;
  }
  h2 {
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.2;
  }
  @media (max-width: 40rem) {
    .banner {
      height: 6rem;
    }
    .text {
      right: 1rem;
      left: 1rem;
    }
    h2 {
      font-size: 1.25rem;
    }
  }
</style>
