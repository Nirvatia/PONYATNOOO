<script lang="ts">
  import { untrack } from "svelte";
  import {
    Pause,
    Play,
    RotateCcw,
    SkipForward,
    StepBack,
    StepForward,
    ListOrdered,
  } from "lucide-svelte";
  import { operations, trace, type Operation } from "./functions";
  import {
    simple,
    basics,
    recurrence,
    search,
    oneInput,
    type Basic,
    type Demo,
  } from "./flow";

  let { op, lesson = "" }: { op: Demo; lesson?: string } = $props();
  const config = untrack(() => {
    const basic = op in simple;
    const one = oneInput(op);
    const [name, base, rule] = basic
      ? [simple[op as Basic], "", ""]
      : operations[op as Operation];
    const plain = ["repeat", "base"].includes(lesson);
    const min = op === "log" ? 2 : 0;
    const examples: Record<string, [x: number, steps: number]> = {
      repeat: [4, 3],
      base: [5, 0],
      memory: [8, 1],
      step: [5, 3],
      search: [2, 6],
      mu: [3, 12],
    };
    const defaults: Partial<Record<Demo, [x: number, steps: number]>> = {
      inputs: [7, 0],
      composition: [7, 0],
      add: [4, 3],
      mul: [4, 3],
      sub: [2, 4],
      pow: [2, 3],
      root: [0, 9],
      log: [2, 8],
      div: [3, 6],
    };
    const [initialX, n] = examples[lesson] ?? defaults[op] ?? [3, 3];
    return { basic, base, rule, one, plain, min, initialX, n, name };
  });
  const { basic, base, one, rule, plain, min, name } = config;
  let x = $state(config.initialX),
    n = $state(config.n),
    slot = $state(1);
  let frame = $state(0),
    playing = $state(false),
    speed = $state(1);
  let backward = $state(false);
  let width = $state(650);
  let compact = $derived(width < 515);
  let W = $derived(compact ? 348 : 610);
  let frames = $derived.by(() => {
    if (basic) return basics(op as Basic, x, slot);
    const operation = op as Operation;
    const run = trace(operation, x, n);
    return base
      ? recurrence(operation, x, run, plain)
      : search(operation, x, n, run);
  });
  let current = $derived(frames[frame] ?? frames[0]);
  let last = $derived(frames.length - 1);
  let complete = $derived(frame === last);
  let logs = $derived(
    frames.flatMap((f, i) => (f.history ? [{ i, text: f.history }] : [])),
  );
  function seek(i: number) {
    playing = false;
    backward = i < frame;
    frame = i;
  }
  function toggle() {
    if (complete) frame = 0;
    backward = false;
    playing = !playing;
  }
  $effect(() => {
    if (!playing) return;
    if (complete) {
      playing = false;
      return;
    }
    const timer = setTimeout(
      () => frame++,
      (current.phase === "take" ? 2250 : 1750) / speed,
    );
    return () => clearTimeout(timer);
  });
  let left = $derived(compact ? 88 : 128);
  let middle = $derived(compact ? 183 : 314);
  let half = $derived(compact ? 56 : 96);
  let end = $derived(compact ? 309 : 544);
  const pos = (i: number) => 111 + (i - (current.ports.length - 1) / 2) * 62;
  function route(i: number) {
    return (
      "M " +
      left +
      " " +
      pos(i) +
      " C " +
      (left + 26) +
      " " +
      pos(i) +
      " " +
      (middle - half - 26) +
      " 111 " +
      (middle - half) +
      " 111"
    );
  }
  let outPath = $derived(
    "M " + (middle + half) + " 111 H " + (end - (compact ? 34 : 49)),
  );
  let feedback = $derived(
    "M " +
      end +
      " 139 V 198 Q " +
      end +
      " 218 " +
      (end - 20) +
      " 218 H " +
      (left / 2 + 20) +
      " Q " +
      left / 2 +
      " 218 " +
      left / 2 +
      " 198 V " +
      (pos(current.ports.length - 1) + 23),
  );
  let prompt = $derived(
    base
      ? plain
        ? "Начало " + x + " · прибавляем по 1"
        : (one ? "h(k,z)" : "h(x,k,z)") + " = " + rule
      : basic
        ? name
        : "Ищем " + rule + " = " + n,
  );
</script>

{#snippet token(d: string, value: number | string)}
  <g class="traveller">
    <rect
      x={String(value).length > 4 ? -24 : -18}
      y="-13"
      width={String(value).length > 4 ? 48 : 36}
      height="26"
      rx="10"
    />
    <text y="5" font-size="13">{value}</text>
    <animateMotion path={d} dur=".72s" repeatCount="1" fill="freeze" />
  </g>
{/snippet}
<div class="simulation" bind:clientWidth={width}>
  <div class="tools">
    <strong>{prompt}</strong>
    <div class="parameters">
      {#if op === "projection"}
        <label>
          Место
          <select bind:value={slot} onchange={() => seek(0)}>
            {#each [0, 1, 2] as i}<option value={i}>{i + 1}</option>{/each}
          </select>
        </label>
      {:else if !one && !["zero", "stuck", "root"].includes(op)}
        <label>
          {op === "composition" || op === "inputs"
            ? "y"
            : op === "log"
              ? "Основание"
              : "x"}
          <select bind:value={x} onchange={() => seek(0)}>
            {#each Array.from({ length: (basic || op === "add" ? 10 : 7) - min }, (_, i) => min + i) as a}<option
                value={a}
              >
                {a}
              </option>{/each}
          </select>
        </label>
      {/if}
      {#if !basic}
        <label>
          {base ? "Шагов" : "Цель t"}
          <select bind:value={n} onchange={() => seek(0)}>
            {#each Array.from({ length: base ? 7 : 17 }, (_, i) => i) as a}<option
                value={a}
              >
                {a}
              </option>{/each}
          </select>
        </label>
      {/if}
    </div>
  </div>
  <div class="plot">
    {#key current}
      <svg
        viewBox={"0 0 " + W + " " + (base ? 244 : 217)}
        role="img"
        aria-label={current.ports.map((p) => p[0] + " = " + p[1]).join(", ") +
          ". " +
          current.block +
          " → " +
          current.output}
      >
        <g class="labels">
          <text x={left / 2 + 6} y="16">
            {current.ports.length ? "Входы" : "Без входов"}
          </text>
          <text x={middle} y="16">
            {current.phase === "start"
              ? "База"
              : current.phase === "update"
                ? "После шага"
                : current.phase === "stop"
                  ? "Итог"
                  : "Действие"}
          </text>
          <text x={end} y="16">Выход</text>
        </g>
        {#each current.ports as p, i}
          <path d={route(i)} class={{ lit: p[2] }} />
        {/each}
        <path d={outPath} class={{ lit: current.output !== "?" }} />
        {#if (base && !complete) || current.phase === "update"}
          <path
            d={feedback}
            class={{ loop: true, lit: current.phase === "update" }}
          />
        {/if}
        {#each current.ports as p, i}
          <g
            class={{
              port: true,
              selected: p[2],
              fresh:
                (current.phase === "update" && i >= current.ports.length - 2) ||
                (current.phase === "start" && i === current.ports.length - 1),
            }}
          >
            <rect x="7" y={pos(i) - 22} width={left - 7} height="44" rx="11" />
            <text
              x={(left + 7) / 2}
              y={pos(i) + 6}
              font-size={compact ? 14 : 18}
            >
              {p[0]} = {p[1]}
            </text>
          </g>
        {/each}
        <rect
          class="operator"
          x={middle - half}
          y="80"
          width={2 * half}
          height="62"
          rx="16"
        />
        <text
          class="operator-text"
          x={middle}
          y="118"
          font-size={compact ? 16 : 21}
        >
          {current.block}
        </text>
        <g
          class={{
            answer: true,
            waiting: current.output === "?",
            absent: current.output === "↑",
          }}
        >
          <rect
            x={end - (compact ? 34 : 49)}
            y="83"
            width={compact ? 68 : 98}
            height="56"
            rx="16"
          />
          <text x={end} y="119" font-size={compact ? 19 : 25}>
            {current.output}
          </text>
        </g>
        {#if !backward}
          {#each current.ports as p, i}
            {#if p[2] && current.phase === "take"}{@render token(
                route(i),
                p[1],
              )}{/if}
          {/each}
          {#if current.phase === "apply" || current.phase === "start"}{@render token(
              outPath,
              current.output,
            )}{/if}
          {#if current.phase === "update"}{@render token(
              feedback,
              current.output,
            )}{/if}
        {/if}
      </svg>
    {/key}
  </div>
  <div class="note" aria-live="polite">
    <span>{frame + 1} / {last + 1}</span><b>{current.title}</b>
    <div>{current.note}</div>
  </div>
  <div class="player">
    <input
      type="range"
      min="0"
      max={last}
      value={frame}
      disabled={!last}
      aria-label="Ход вычисления"
      oninput={(event) => seek(+event.currentTarget.value)}
    />
    <button onclick={() => seek(0)} aria-label="Сначала" title="Сначала">
      <RotateCcw size={17} />
    </button>
    <button
      onclick={() => seek(frame - 1)}
      disabled={!frame}
      aria-label="Назад на шаг"
      title="Назад на шаг"
    >
      <StepBack size={18} />
    </button>
    <button
      onclick={toggle}
      disabled={!last}
      aria-label={playing ? "Пауза" : "Воспроизвести"}
      title={playing ? "Пауза" : "Воспроизвести"}
    >
      {#if playing}<Pause size={18} />{:else}<Play size={18} />{/if}
    </button>
    <button
      class="primary-button"
      disabled={complete}
      onclick={() => seek(frame + 1)}
    >
      Шаг <StepForward size={17} />
    </button>
    <button
      disabled={complete}
      onclick={() => seek(last)}
      aria-label="До конца"
      title="До конца"
    >
      <SkipForward size={17} />
    </button>
    <select aria-label="Скорость" bind:value={speed}>
      {#each [0.5, 1, 2] as rate}<option value={rate}>{rate}×</option>{/each}
    </select>
  </div>
  {#if logs.length}
    <details>
      <summary><ListOrdered size={16} /> Запись вычисления</summary>
      {#each logs as log}
        <button
          class="log"
          disabled={log.i > frame}
          onclick={() => seek(log.i)}
        >
          <span>{log.i + 1}</span>{log.i <= frame ? log.text : "…"}
        </button>
      {/each}
    </details>
  {/if}
</div>

<style>
  .simulation {
    border: 1px solid var(--rule);
    border-radius: 18px;
    overflow: hidden;
    background: var(--surface);
    margin: 1rem 0 1.6rem;
    container-type: inline-size;
  }
  .tools,
  .parameters,
  label,
  .player,
  .player button {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .tools {
    padding: 0.8rem 1.25rem;
    justify-content: space-between;
    font-size: 0.95rem;
    color: var(--ink);
  }
  label {
    color: var(--muted);
    gap: 0.4rem;
    font-size: 0.86rem;
  }
  select {
    padding: 0.4rem;
    border: 1px solid var(--rule);
    background: var(--bg);
    border-radius: 8px;
    cursor: pointer;
  }
  .plot {
    background:
      radial-gradient(circle, var(--rule) 0.8px, transparent 1px) center / 16px
        16px,
      var(--bg);
    padding: 0.65rem;
  }
  svg {
    display: block;
    width: 100%;
    max-width: 660px;
    margin: auto;
    overflow: visible;
  }
  text {
    text-anchor: middle;
    fill: var(--text);
    font-family: var(--serif);
    font-variant-numeric: tabular-nums;
  }
  .labels text {
    fill: var(--muted);
    font: 600 13px var(--sans);
  }
  rect {
    stroke: var(--rule);
    fill: var(--surface);
  }
  path {
    fill: none;
    stroke: var(--rule);
    stroke-width: 2;
  }
  .loop {
    stroke-dasharray: 5 5;
  }
  path.lit {
    stroke: var(--green);
  }
  .selected rect,
  .answer rect,
  .fresh rect {
    fill: var(--tint);
    stroke: var(--green);
  }
  .answer text,
  .fresh text,
  .selected text {
    fill: var(--green);
  }
  .answer.waiting rect {
    stroke: var(--muted);
    fill: var(--surface);
    stroke-dasharray: 4 4;
  }
  .answer.waiting text {
    fill: var(--muted);
  }
  .absent text {
    fill: var(--hot);
  }
  .absent rect {
    stroke: var(--hot);
  }
  .operator {
    fill: var(--lavender);
    stroke: var(--accent);
  }
  .operator-text {
    fill: var(--accent);
  }
  .traveller {
    animation: pass 0.72s both;
  }
  .traveller rect {
    fill: var(--green);
    stroke: var(--bg);
  }
  .traveller text {
    fill: var(--bg);
    font-weight: bold;
  }
  @keyframes pass {
    0%,
    100% {
      opacity: 0;
    }
    15%,
    80% {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .traveller {
      display: none;
    }
  }
  .note {
    padding: 1rem 1.3rem 0.6rem;
    min-height: 6rem;
    color: var(--text);
    font-size: 0.92rem;
  }
  .note b {
    color: var(--green);
  }
  .note span {
    float: right;
    color: var(--muted);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }
  .note div {
    margin-top: 0.25rem;
  }
  .player {
    padding: 0 1.2rem 0.85rem;
  }
  .player input {
    width: 100%;
    accent-color: var(--green);
    cursor: pointer;
    height: 1.55rem;
  }
  .player button {
    min-width: 38px;
    min-height: 40px;
    justify-content: center;
    border-radius: 9px;
  }
  .player button:not(.primary-button):hover:enabled {
    background: var(--soft);
  }
  .player select {
    margin-left: auto;
  }
  .primary-button {
    padding: 0.6rem 1rem;
  }
  details {
    padding: 0.8rem 1.25rem;
  }
  summary {
    font-size: 0.86rem;
    color: var(--muted);
  }
  .log {
    display: block;
    width: 100%;
    padding: 0.4rem 0.1rem;
    font: 1rem var(--serif);
  }
  .log span {
    display: inline-block;
    width: 2.4rem;
    font: 0.8rem var(--sans);
    color: var(--muted);
  }
  @container (max-width:440px) {
    .tools,
    .player,
    .note,
    details {
      padding-inline: 0.75rem;
    }
    .plot {
      padding: 0.5rem 0.15rem;
    }
    .player {
      gap: 0.15rem;
    }
    .player button {
      min-width: 32px;
    }
    .primary-button {
      padding: 0.6rem 0.5rem;
      gap: 0.3rem;
    }
    .player select {
      font-size: 0.8rem;
      padding: 0.45rem 0.15rem;
    }
    .note {
      min-height: 6.25rem;
      padding-block: 0.7rem 0.35rem;
      font-size: 0.87rem;
    }
    .tools {
      padding-block: 0.55rem;
      gap: 0.35rem;
    }
    .player {
      padding-bottom: 0.55rem;
    }
  }
  @container (max-width:305px) {
    .player {
      padding-inline: 0.4rem;
      gap: 0.1rem;
    }
    .player .primary-button :global(svg) {
      display: none;
    }
    .player select {
      max-width: 49px;
    }
    .tools {
      font-size: 0.88rem;
    }
  }
</style>
