<script lang="ts">
  import { onMount } from "svelte";
  import { Pause, Play } from "lucide-svelte";

  let { ticket, light }: { ticket: number; light: boolean } = $props();
  let canvas: HTMLCanvasElement;
  let pixels = $state(0);
  let visible = $state(false);
  let paused = $state(true);
  let elapsed = 0;
  const { PI, sin, cos } = Math;
  const width = 640,
    height = 470;

  onMount(() => {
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
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
      motion.removeEventListener("change", followPreference);
    };
  });

  // Reuse the canvas and point buffer as the ribbon moves.
  function renderer(id: number, day: boolean, small: boolean) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const density = small ? 0.75 : 2;
    canvas.width = width * density;
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);

    const ink = ctx.createLinearGradient(80, 60, 520, 395);
    (day
      ? ["#795299", "#4955a8", "#a95152", "#a3512c"]
      : ["#9f9af7", "#b8c2ff", "#f2b9ba", "#ffcb88"]
    ).forEach((c, i) => ink.addColorStop(i / 3, c));
    ctx.strokeStyle = ink;
    ctx.lineWidth = small ? 2.4 : 1.12;

    const variation = (id + 6) * 0.63;
    const turns = [3, 5, 3, 7][(id - 1) % 4];
    const bend = 0.52 + 0.17 * sin(variation);
    const tilt = 0.23 + 0.22 * cos(variation);
    const samples = small ? 200 : 420;
    const strokes = small ? 15 : 34;
    const points = new Float32Array(samples * strokes * 2);

    return (seconds: number) => {
      // A slow shift of the projection and a travelling twist across the strands.
      const angle = tilt + 0.13 * sin(seconds * 0.51);
      const depth = 0.85 * sin(angle);
      const projection = cos(angle);
      const phase = 0.59 * sin(seconds * 0.38);
      const roll = 0.14 * sin(seconds * 0.29);
      let x1 = Infinity,
        y1 = Infinity,
        x2 = -Infinity,
        y2 = -Infinity;
      let index = 0;
      for (let j = 0; j < strokes; j++) {
        const v = j / (strokes - 1);
        const twist = 0.12 * (sin(seconds * 0.76 - v * PI) + sin(v * PI));
        const a0 = v * 1.67 + variation + phase + twist;
        const b0 = variation * 0.49 + v * 0.45 - 0.15 + roll;
        const radiusScale = bend + 0.13 * cos(v * PI);
        for (let i = 0; i < samples; i++) {
          const t = (2 * PI * i) / samples;
          const a = turns * t + a0;
          const b = 2 * t + b0;
          const radius = 1 + radiusScale * cos(a);
          const x = radius * cos(b);
          const y = radius * sin(b) * projection - depth * sin(a);
          x1 = Math.min(x, x1);
          x2 = Math.max(x, x2);
          y1 = Math.min(y, y1);
          y2 = Math.max(y, y2);
          points[index++] = x;
          points[index++] = y;
        }
      }

      ctx.clearRect(0, 0, width, height);
      const sx = 545 / (x2 - x1),
        sy = 400 / (y2 - y1);
      const dx = (width - (x1 + x2) * sx) / 2;
      const dy = (height - (y1 + y2) * sy) / 2;
      index = 0;
      for (let j = 0; j < strokes; j++) {
        ctx.beginPath();
        for (let i = 0; i < samples; i++) {
          ctx.lineTo(points[index++] * sx + dx, points[index++] * sy + dy);
        }
        ctx.closePath();
        ctx.globalAlpha =
          (day ? 0.66 : 0.85) * (0.8 + 0.2 * cos((j / strokes) * PI * 2));
        ctx.stroke();
      }
    };
  }

  $effect(() => {
    if (!pixels) return;
    const draw = renderer(ticket, light, pixels < 200);
    if (!draw) return;
    draw(elapsed);
    if (!visible || paused) return;
    let last = performance.now();
    let frame: number;
    function animate(now: number) {
      elapsed += Math.max(0, Math.min(now - last, 64)) / 1000;
      last = now;
      draw?.(elapsed);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  });
</script>

<button
  class="ribbon"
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
