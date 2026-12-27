<script lang="ts">
  import { untrack } from "svelte";
  import { operations, trace, type Operation } from "./functions";
  import { StepForward, RotateCcw } from "lucide-svelte";

  let { op }: { op: Operation } = $props();
  const [, base, rule] = untrack(() => operations[op]);
  const min = untrack(() => (op === "log" ? 2 : 0));
  let x = $state(
    untrack(() => (op === "pow" || op === "log" || op === "sub" ? 2 : 3)),
  );
  let target = $state(
    untrack(() => (base ? 3 : op === "root" ? 9 : op === "log" ? 8 : 6)),
  );
  let step = $state(0);
  let run = $derived(trace(op, x, target));
  let finished = $derived(step === run.rows.length - 1);
</script>

<div class="simulation">
  <div class="controls">
    {#if op !== "root"}
      <label>
        {op === "log" ? "Основание" : "x"}
        <select bind:value={x} onchange={() => (step = 0)}>
          {#each Array.from({ length: 7 - min }, (_, i) => min + i) as n}<option
              value={n}
            >
              {n}
            </option>{/each}
        </select>
      </label>
    {/if}
    <label>
      {base ? "Число шагов" : "Цель t"}
      <select bind:value={target} onchange={() => (step = 0)}>
        {#each Array.from({ length: base ? 7 : 17 }, (_, i) => i) as n}<option
            value={n}
          >
            {n}
          </option>{/each}
      </select>
    </label>
    <button onclick={() => (step = 0)} aria-label="Сначала" title="Сначала">
      <RotateCcw size={17} />
    </button>
  </div>
  <div class="rule">
    {base ? "Старт " + base + " · h(x,k,z) = " : "Проверяем "}{rule}{base
      ? ""
      : " = " + target}
  </div>
  <div class="lines" aria-live="polite">
    {#each run.rows.slice(0, step + 1) as r}
      <div class={{ current: r.index === step }}>
        <span>{base ? "k" : "y"} = {r.index}</span>
        <b>{r.work} {r.index || !base ? "=" : "→"} {r.value}</b>
        <span>{r.note}</span>
      </div>
    {/each}
    {#if finished}<p>{run.result}</p>{/if}
  </div>
  <div class="controls">
    <button class="primary-button" disabled={finished} onclick={() => step++}>
      <StepForward size={15} />
      {base ? "Шаг" : "Следующая проба"}
    </button>
    <button disabled={finished} onclick={() => (step = run.rows.length - 1)}>
      До конца
    </button>
  </div>
</div>

<style>
  .simulation {
    border: 1px solid var(--rule);
    border-radius: 15px;
    padding: 1rem;
    margin-block: 1.1rem;
  }
  .controls,
  label {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    flex-wrap: wrap;
  }
  label {
    gap: 0.4rem;
  }
  .controls:first-child button {
    margin-left: auto;
    padding: 0.45rem;
  }
  .controls button {
    font-size: 0.9rem;
  }
  select {
    padding: 0.4rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--soft);
  }
  .rule {
    margin-top: 1rem;
    font-size: 0.94rem;
    color: var(--muted);
  }
  .lines {
    margin: 0.65rem 0 1rem;
    font-variant-numeric: tabular-nums;
  }
  .lines div {
    display: grid;
    grid-template-columns: 19% 39% 42%;
    align-items: center;
    padding: 0.55rem;
    font-size: 0.9rem;
    border-radius: 7px;
    color: var(--muted);
  }
  .lines .current {
    background: var(--tint);
    color: var(--green);
  }
  .lines p {
    margin: 0.8rem 0.5rem;
    color: var(--ink);
  }
  .lines span:last-child {
    text-align: right;
    font-size: 0.85em;
  }
  @media (max-width: 450px) {
    .lines div {
      grid-template-columns: 24% 1fr;
    }
    .lines span:last-child {
      grid-column: 2;
      text-align: left;
    }
    .controls {
      gap: 0.65rem;
    }
    .primary-button {
      padding: 0.8rem;
    }
  }
</style>
