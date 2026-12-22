<script lang="ts">
  import { onMount } from "svelte";
  import { createRibbon } from "./ribbon";
  import { Pause, Play } from "lucide-svelte";

  let { ticket, light }: { ticket: number; light: boolean } = $props();
  let canvas: HTMLCanvasElement;
  let pixels = $state(0);
  let visible = $state(false);
  let paused = $state(true);
  let elapsed = 0;
  let renderer = $state.raw<ReturnType<typeof createRibbon>>();
  let seed = 0;
  let lastTicket = 0;
  let transitionStart = 0;
  let initialSeed = 0;
  let distance = 0;

  onMount(() => {
    const setup = () => {
      renderer = createRibbon(canvas);
    };
    const lost = (event: Event) => {
      event.preventDefault();
      renderer = undefined;
    };
    setup();
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", setup);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const followPreference = () => {
      paused = motion.matches;
    };
    followPreference();
    motion.addEventListener("change", followPreference);
    let inView = false;
    const updateVisibility = () => {
      visible = inView && !document.hidden;
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateVisibility();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      renderer?.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", setup);
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
      motion.removeEventListener("change", followPreference);
    };
  });

  $effect(() => {
    const engine = renderer;
    if (!pixels || !engine) return;
    const target = ((ticket - 1) * 2.4) % (2 * Math.PI);
    const day = light;
    const width = Math.min(1152, Math.round(pixels * 2));
    if (
      canvas.width !== width ||
      canvas.height !== Math.round((width * 470) / 640)
    ) {
      canvas.width = width;
      canvas.height = Math.round((width * 470) / 640);
    }
    if (lastTicket !== ticket) {
      if (!lastTicket || paused) seed = target;
      // Take the short way around the circle, even on a quick second tap.
      const offset = target - seed;
      initialSeed = seed;
      distance = Math.atan2(Math.sin(offset), Math.cos(offset));
      transitionStart = elapsed;
      lastTicket = ticket;
    }
    engine.draw(elapsed, seed, day);
    if (!visible || paused) return;
    let last = performance.now();
    let frame: number;
    function animate(now: number) {
      const dt = Math.max(0, Math.min(now - last, 80)) / 1000;
      last = now;
      elapsed += dt;
      const t = Math.min(1, (elapsed - transitionStart) / 1.35);
      seed = initialSeed + distance * t * t * (3 - 2 * t);
      engine?.draw(elapsed, seed, day);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  });
</script>

<button
  class="ribbon"
  disabled={!renderer}
  aria-label={paused
    ? "Запустить анимацию ленты"
    : "Приостановить анимацию ленты"}
  onclick={() => (paused = !paused)}
>
  <canvas bind:this={canvas} bind:clientWidth={pixels} aria-hidden="true"
  ></canvas>
  <span aria-hidden="true">
    {#if paused}<Play size={16} />{:else}<Pause size={16} />{/if}
  </span>
</button>

<style>
  .ribbon {
    display: block;
    position: relative;
    pointer-events: auto;
    width: 100%;
  }
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 640/470;
    height: auto;
  }
  .ribbon:disabled {
    background: url("/mark.svg") center / auto 66% no-repeat;
    opacity: 1;
    cursor: default;
  }
  :disabled span {
    display: none;
  }
  span {
    position: absolute;
    right: 6%;
    bottom: 4%;
    color: var(--muted);
    opacity: 0;
  }
  .ribbon:focus-visible span {
    opacity: 1;
  }
  @media (hover: hover) and (min-width: 701px) {
    .ribbon:hover span {
      opacity: 1;
    }
  }
</style>
