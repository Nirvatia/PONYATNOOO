<script lang="ts">
  import { goals, volume, emptyActivity, type Progress } from "./progress";
  import { ArrowUpRight, CalendarCheck, Flame } from "lucide-svelte";
  let {
    progress,
    today,
    confirmed,
    due,
    streak,
    update,
    open,
  }: {
    progress: Progress;
    today: string;
    confirmed: number;
    due: number;
    streak: number;
    update: (value: number) => void;
    open?: () => void;
  } = $props();
  let total = $derived(volume(progress.activity[today] ?? emptyActivity()));
  let percent = $derived(Math.min(100, (total / progress.goal) * 100));
</script>

<div class="dash">
  <div class="goal">
    <svg viewBox="0 0 46 46" aria-hidden="true">
      <circle cx="23" cy="23" r="20" pathLength="100" />
      <circle
        cx="23"
        cy="23"
        r="20"
        pathLength="100"
        stroke-dasharray={percent + " 100"}
      />
    </svg>
    <div>
      <label>
        {#if total >= progress.goal}Готово{:else}<span class="caption">
            Цель<span>&nbsp;на день</span>
          </span>{/if}
        <select
          aria-label="Цель на день"
          value={progress.goal}
          onchange={(e) => update(Number(e.currentTarget.value))}
        >
          {#each goals as goal}<option value={goal}>{goal}</option>{/each}
        </select>
      </label>
      <strong>{total} из {progress.goal}</strong> <span>заданий</span>
    </div>
  </div>
  <button onclick={open} disabled={!open} class="overview">
    <div><span>Готовность к экзамену</span> <b>{confirmed} / 21</b></div>
    <div class="segments" aria-hidden="true">
      {#each Array(21) as _, i}<i class={{ filled: i < confirmed }}></i>{/each}
    </div>
  </button>
  <button class="numbers" onclick={open} disabled={!open}>
    <span><CalendarCheck size={18} /> К повторению <b>{due}</b></span>
    <span><Flame size={18} /> Дней подряд <b>{streak}</b></span>
    {#if open}<ArrowUpRight size={17} />{/if}
  </button>
</div>

<style>
  .dash {
    display: grid;
    grid-template-columns: 1fr 1.45fr 1fr;
    align-items: center;
    padding: 1.15rem 1.55rem;
    border: 1px solid var(--rule);
    border-radius: 16px;
    background: var(--surface);
    gap: clamp(1rem, 3vw, 3rem);
    color: var(--muted);
    font-size: 0.87rem;
  }
  .dash button,
  label {
    color: var(--muted);
    font-size: inherit;
  }
  .dash button:disabled {
    opacity: 1;
    cursor: default;
  }
  .goal,
  label,
  .overview > div,
  .numbers span {
    display: flex;
    align-items: center;
    gap: 0.65rem;
  }
  .goal {
    gap: 0.95rem;
  }
  .goal svg {
    width: 48px;
    transform: rotate(-90deg);
  }
  circle {
    fill: none;
    stroke-width: 4;
    stroke: var(--rule);
  }
  circle + circle {
    stroke: var(--green);
    transition: stroke-dasharray 0.25s;
  }
  strong,
  b {
    color: var(--ink);
    font-weight: 760;
    font-variant-numeric: tabular-nums;
  }
  strong {
    font-size: 1.06rem;
  }
  select {
    color: var(--accent);
    background: var(--surface);
    font-size: 0.9rem;
    padding: 0.1rem;
    border: 0;
  }
  .overview > div {
    justify-content: space-between;
  }
  .overview .segments {
    gap: 3px;
    margin-top: 0.7rem;
  }
  i {
    height: 8px;
    flex: 1;
    background: var(--rule);
    border-radius: 2px;
  }
  .filled {
    background: var(--accent);
  }
  .numbers {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.55rem 1.6rem;
  }
  .numbers span {
    grid-column: 1;
  }
  .numbers :global(svg) {
    color: var(--hot);
  }
  .numbers > :global(svg) {
    grid-row: 1/3;
    grid-column: 2;
    color: var(--muted);
  }
  .numbers b {
    margin-left: auto;
  }
  @media (min-width: 851px) and (max-width: 1000px) {
    .caption span {
      display: none;
    }
  }
  @media (max-width: 850px) {
    .dash {
      grid-template-columns: 1fr 1fr;
      padding: 1rem;
    }
    .overview {
      grid-column: 1/-1;
      grid-row: 2;
    }
    .numbers {
      grid-template-columns: 1fr;
    }
    .numbers > :global(svg) {
      display: none;
    }
  }
  @media (max-width: 500px) {
    .dash {
      gap: 0.9rem 0.5rem;
      font-size: 0.81rem;
      padding: 0.85rem;
    }
    .goal {
      gap: 0.5rem;
    }
    .goal svg {
      width: 33px;
    }
    .numbers span,
    label {
      gap: 0.3rem;
    }
    .goal span:not(.caption) {
      display: none;
    }
    .overview .segments {
      margin-top: 0.4rem;
    }
  }
  @media (max-width: 359px) {
    .goal svg,
    .numbers :global(svg) {
      display: none;
    }
  }
</style>
