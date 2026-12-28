<script lang="ts">
  import { tick } from "svelte";
  import {
    ArrowRight,
    Check,
    ChevronLeft,
    CornerDownLeft,
    RotateCcw,
    SkipForward,
    X,
  } from "lucide-svelte";
  import {
    parseFormula,
    root,
    leaves,
    rule,
    expand,
    nextStep,
    exampleFor,
    atoms,
    valuations,
    evaluate,
    type Branch,
    type Bit,
    type Mark,
  } from "./tableau";

  const examples = [
    "(A ∨ B) → (B ∨ A)",
    "A → A",
    "A ∨ ¬A",
    "A → B",
    "(A ∧ B) → A",
    "(A → B) → (B → A)",
    "¬(A ∨ B) → (¬A ∧ ¬B)",
  ];
  let input = $state(examples[0]),
    initial = $state<Bit>(0);
  let error = $state("");
  let field: HTMLInputElement;
  let board = $state<HTMLDivElement>();
  let history = $state.raw<Branch[]>([root(parseFormula(examples[0]), 0)]);
  let applied = $state.raw<Mark[]>([]);
  let at = $state(0),
    selected = $state("0"),
    move = $state("");
  let tree = $derived(history[at]);
  let first = $derived(tree.own[0]);
  let formula = $derived(first.formula);
  let tips = $derived(leaves(tree));
  let active = $derived(tips.find((b) => b.path === selected) ?? tips[0]);
  let choice = $derived(
    active.pending.find((m) => m.id === move) ?? active.pending[0],
  );
  let pending = $derived(nextStep(tree));
  let finished = $derived(!pending);
  let open = $derived(tips.filter((b) => !b.conflict && !b.pending.length));
  let conflicts = $derived(new Set(active.conflict ?? []));
  let witness = $derived(
    open.length
      ? exampleFor(open.includes(active) ? active : open[0])
      : undefined,
  );
  let names = $derived(atoms(formula));
  let rows = $derived(valuations(formula));
  let matches = $derived(
    rows.filter((row) => evaluate(formula, row) === first.bit),
  );
  let mode = $state<"tree" | "values">("tree");
  let guess = $state("");
  let hint = $derived(choice ? rule(choice) : undefined);

  function build(text = input, bit = initial) {
    input = text;
    initial = bit;
    try {
      const f = parseFormula(text);
      history = [root(f, bit)];
      applied = [];
      at = 0;
      selected = "0";
      move = "";
      guess = "";
      error = "";
    } catch (e) {
      error = (e as Error).message;
    }
  }
  function insert(symbol: string) {
    const from = field.selectionStart ?? input.length;
    const to = field.selectionEnd ?? from;
    input = input.slice(0, from) + symbol + input.slice(to);
    field.focus();
    tick().then(() =>
      field.setSelectionRange(from + symbol.length, from + symbol.length),
    );
  }
  function focusTip(branch: Branch) {
    selected = branch.path;
    move = branch.pending.find((m) => !rule(m).branching)?.id ?? "";
    guess = "";
  }
  async function reveal() {
    await tick();
    const card = board?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!card || !board) return;
    const offset =
      card.getBoundingClientRect().left - board.getBoundingClientRect().left;
    if (offset < 0 || offset + card.offsetWidth > board.clientWidth)
      board.scrollLeft += offset + card.offsetWidth / 2 - board.clientWidth / 2;
    const top =
      card.getBoundingClientRect().top - board.getBoundingClientRect().top;
    if (top < 0 || top + card.offsetHeight > board.clientHeight)
      board.scrollTop += top + card.offsetHeight + 24 - board.clientHeight;
  }
  function seek(n: number) {
    at = n;
    const ends = leaves(history[n]);
    focusTip(
      nextStep(history[n])?.leaf ??
        ends.find((b) => !b.conflict) ??
        ends.at(-1)!,
    );
    void reveal();
  }
  function advance(all = false) {
    if (!pending) return;
    const steps = applied.slice(0, at);
    const list = history.slice(0, at + 1);
    let next = choice ? { leaf: active, chosen: choice } : pending;
    for (;;) {
      const updated = expand(list.at(-1)!, next.leaf.path, next.chosen.id);
      steps.push(next.chosen);
      list.push(updated);
      const following = nextStep(updated);
      if (!all || !following) break;
      next = following;
    }
    applied = steps;
    history = list;
    seek(list.length - 1);
  }
  const label = (m: Mark) => m.formula.text + " = " + m.bit;
</script>

{#snippet branch(node: Branch)}
  <div class="branch">
    {#snippet marks()}
      {#each node.own as m}
        <span class={{ conflict: conflicts.has(m), chosen: choice === m }}>
          {m.formula.text} <b class={{ truth: !!m.bit }}>{m.bit}</b>
        </span>
      {/each}
    {/snippet}
    {#if node.children.length}
      <div class="card">{@render marks()}</div>
      {#if node.expanded}
        <div class="connector">
          {rule(node.expanded).branching ? "β" : "α"} · {node.expanded.formula
            .op}
        </div>
      {/if}
      <div class="offspring">
        {#each node.children as child}{@render branch(child)}{/each}
      </div>
    {:else}
      <button
        class="card"
        aria-pressed={node.path === active.path}
        onclick={() => focusTip(node)}
      >
        {@render marks()}
        {#if node.conflict}<small class="bad"><X size={15} /> Замкнута</small>
        {:else if node.pending.length}<small>
            Раскрыть · {node.pending.length}
          </small>
        {:else}<small class="good"><Check size={15} /> Открыта</small>{/if}
      </button>
    {/if}
  </div>
{/snippet}

<div class="composer">
  <form
    onsubmit={(e) => {
      e.preventDefault();
      build();
    }}
  >
    <input
      bind:this={field}
      bind:value={input}
      aria-label="Формула"
      spellcheck="false"
      maxlength={80}
    />
    <select aria-label="Отметка в корне" bind:value={initial}>
      <option value={0}>= 0 · ложь</option>
      <option value={1}>= 1 · истина</option>
    </select>
    <button class="primary-button">
      Построить <CornerDownLeft size={16} />
    </button>
  </form>
  <div class="keys">
    {#each ["¬", "∧", "∨", "→", "(", ")"] as key}<button
        onclick={() => insert(key)}
      >
        {key}
      </button>{/each}
    <select
      aria-label="Примеры"
      value=""
      onchange={(e) => {
        build(e.currentTarget.value);
        e.currentTarget.value = "";
      }}
    >
      <option value="" disabled>Примеры</option>
      {#each examples as example}<option>{example}</option>{/each}
    </select>
  </div>
  {#if error}<p class="bad" role="status">{error}</p>{/if}
  <details>
    <summary>Как читать таблицу и вводить формулы</summary>
    <p>
      Чтобы доказать, что формула всегда истинна, попробуйте сделать её ложной.
      Выберите 0 в корне. Для проверки возможности истины поставьте 1. Число
      рядом с формулой означает требуемое значение.
    </p>
    <p>
      Вводите латинские буквы и скобки. Подойдут !, &amp;, | и -&gt;. Сначала
      выполняется ¬, затем ∧, ∨ и в конце →. Импликации группируются справа.
      Можно использовать до четырёх разных букв и восьми связок.
    </p>
    <p>
      Щёлкните конечную вершину и выберите, какую формулу раскрыть на этой
      ветке. Ветка содержит всё, что записано от корня до неё. Две разные
      отметки одной формулы замыкают ветку.
    </p>
  </details>
</div>

<div class="workspace">
  <div>
    <div class="switch">
      <button
        aria-pressed={mode === "tree"}
        onclick={() => {
          mode = "tree";
          void reveal();
        }}
      >
        Дерево
      </button>
      <button
        aria-pressed={mode === "values"}
        onclick={() => (mode = "values")}
      >
        Таблица истинности
      </button>
    </div>
    {#if mode === "tree"}
      <div class="board" bind:this={board}>
        <div class="tree">{@render branch(tree)}</div>
      </div>
      <div class="controls">
        <button
          disabled={!at}
          aria-label="Сначала"
          title="Сначала"
          onclick={() => seek(0)}
        >
          <RotateCcw size={17} />
        </button>
        <button disabled={!at} onclick={() => seek(at - 1)}>
          <ChevronLeft size={16} /> Назад
        </button>
        <button
          class="primary-button"
          disabled={finished}
          onclick={() => advance()}
        >
          Шаг <ArrowRight size={17} />
        </button>
        <button disabled={finished} onclick={() => advance(true)}>
          <SkipForward size={16} /> До конца
        </button>
      </div>
    {:else}
      <p>
        Выделены все наборы, при которых формула имеет требуемое значение {first.bit}.
      </p>
      <table>
        <thead>
          <tr>
            {#each names as name}<th>{name}</th>{/each}<th>{formula.text}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row}<tr
              class={{ matching: evaluate(formula, row) === first.bit }}
            >
              {#each names as name}<td>{row[name]}</td>{/each}
              <td>{evaluate(formula, row)}</td>
            </tr>{/each}
        </tbody>
      </table>
    {/if}
  </div>

  <aside aria-live="polite">
    {#if mode === "values"}
      <div class="folio">
        Подходящих наборов · {matches.length} из {rows.length}
      </div>
      <h2>
        {!matches.length
          ? first.bit
            ? "Формула всегда ложна"
            : "Формула всегда истинна"
          : matches.length === rows.length
            ? first.bit
              ? "Формула всегда истинна"
              : "Формула всегда ложна"
            : "Результат зависит от входов"}
      </h2>
      <p>
        Каждая строка задаёт значения букв. В последнем столбце стоит значение
        всей формулы.
      </p>
      {#if matches.length}
        <p>
          Например, при {names
            .map((key) => key + " = " + matches[0][key])
            .join(", ")} получаем {first.bit}.
        </p>
      {:else}
        <p>
          Ни в одной строке нет {first.bit} в последнем столбце. Все ветки дерева
          с такой отметкой в корне замкнутся.
        </p>
      {/if}
    {:else}
      <div class="folio">
        Шаг {at} · Замкнуто {tips.filter((b) => b.conflict).length} из {tips.length}
      </div>
      {#if finished}
        {#if witness}
          <h2>Есть открытая ветка</h2>
          <p>
            {active.conflict
              ? "Набор взят с другой, открытой ветки."
              : "Набор взят с выбранной открытой ветки."} Он даёт в корне {first.bit}.
            {first.bit
              ? "Формула выполнима."
              : "Это контрпример. Формула не является тавтологией."}
          </p>
          <div class="values">
            {#each names as key}<b>{key} = {witness[key]}</b>{/each}
          </div>
          <p>
            Буквам без отметки на выбранной для примера ветке дали 0. Можно
            сверить результат по таблице истинности.
          </p>
        {:else}
          <h2>Все ветки замкнуты</h2>
          <p>
            Получить {first.bit} невозможно. {first.bit
              ? "Формула всегда ложна."
              : "Формула всегда истинна. Мы доказали, что это тавтология."}
          </p>
        {/if}
      {:else if choice && hint}
        <h2>Как раскрыть?</h2>
        <p>Выберите формулу на ветке.</p>
        {#each active.pending as m}
          <button
            class="formula"
            aria-pressed={choice === m}
            onclick={() => {
              move = m.id;
              guess = "";
            }}
          >
            {label(m)}
          </button>
        {/each}
        <div class="values">
          <button aria-pressed={guess === "α"} onclick={() => (guess = "α")}>
            α · Вместе
          </button>
          <button aria-pressed={guess === "β"} onclick={() => (guess = "β")}>
            β · Развилка
          </button>
        </div>
        {#if guess}
          <p
            class={{
              good: (guess === "β") === hint.branching,
              bad: (guess === "β") !== hint.branching,
            }}
          >
            {(guess === "β") === hint.branching
              ? "Верно. "
              : hint.branching
                ? "Нужна развилка. "
                : "Одна ветка. "}{hint.why}
          </p>
          <p>
            {hint.children
              .map((group) => group.map(label).join(" и "))
              .join(" или ")}
          </p>
        {:else}
          <p>
            Сделайте прогноз или нажмите «Шаг», чтобы сразу применить правило.
          </p>
        {/if}
      {:else}
        <h2>{active.conflict ? "Ветка замкнута" : "Ветка открыта"}</h2>
        <p>
          Здесь больше нет шагов. Выберите другую ветку или нажмите «Шаг» для
          продолжения.
        </p>
      {/if}
      {#if active.conflict}
        <p class="bad">
          Конфликт на выбранной ветке. {label(active.conflict[0])} и {label(
            active.conflict[1],
          )} одновременно невозможны.
        </p>
      {:else if !active.pending.length && witness}
        <p class="good">
          Проверка подстановкой даёт {evaluate(formula, witness)}.
        </p>
      {/if}
      {#if at}
        <details open>
          <summary>Последнее правило</summary>
          <p>{label(applied[at - 1])}. {rule(applied[at - 1]).why}</p>
        </details>
      {/if}
    {/if}
  </aside>
</div>

<style>
  .composer {
    padding: 1.15rem 1.4rem;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 16px;
    margin-bottom: 1.5rem;
  }
  form,
  .keys,
  .controls,
  .switch,
  .values {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    flex-wrap: wrap;
  }
  input,
  select,
  .keys button,
  .switch button,
  .values button,
  .formula {
    border: 1px solid var(--rule);
    background: var(--bg);
    border-radius: 9px;
    padding: 0.65rem 0.95rem;
  }
  input {
    font: 1.33rem var(--serif);
    flex: 1;
    min-width: 0;
  }
  .keys {
    margin-top: 0.7rem;
    gap: 0.4rem;
  }
  .keys button {
    padding: 0.25rem 0.4rem;
    width: 38px;
    text-align: center;
    font: 1.05rem var(--serif);
    min-height: 36px;
  }
  .keys select {
    padding: 0.45rem;
    max-width: 215px;
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr);
    gap: 2rem;
  }
  .workspace > div {
    min-width: 0;
  }
  .switch {
    margin-bottom: 1rem;
  }
  .switch button,
  .values button {
    font-size: 0.9rem;
  }
  [aria-pressed="true"]:not(.card) {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--lavender);
  }
  .board {
    overflow: auto;
    max-height: min(65vh, 680px);
    border: 1px solid var(--rule);
    border-radius: 16px;
    background:
      radial-gradient(circle, var(--rule) 0.8px, transparent 1px) center / 16px
        16px,
      var(--bg);
    min-height: 240px;
  }
  .tree {
    width: max-content;
    min-width: 100%;
    padding: 1.6rem 0.5rem;
  }
  .offspring,
  .branch {
    display: flex;
    position: relative;
  }
  .branch {
    align-items: center;
    flex-direction: column;
    padding: 0 0.45rem;
  }
  .offspring > .branch {
    padding-top: 18px;
  }
  .offspring > .branch::before,
  .offspring > .branch::after {
    position: absolute;
    content: "";
    top: 0;
    width: 50%;
    height: 18px;
    border-top: 1.5px solid var(--faint);
  }
  .offspring > .branch:first-child::before {
    right: 0;
    border-left: 1.5px solid var(--faint);
    border-radius: 8px 0 0 0;
  }
  .offspring > .branch:last-child::after {
    left: 0;
    border-right: 1.5px solid var(--faint);
    border-radius: 0 8px 0 0;
  }
  .offspring > .branch:first-child::after,
  .offspring > .branch:last-child::before {
    display: none;
  }
  .offspring > .branch:only-child::before {
    display: block;
    border-top: none;
    border-radius: 0;
  }
  .connector {
    display: grid;
    place-items: center;
    position: relative;
    font-size: 0.75rem;
    color: var(--muted);
    height: 44px;
    padding-left: 4rem;
  }
  .connector:before {
    content: "";
    position: absolute;
    left: 50%;
    height: 100%;
    border-left: 1.5px solid var(--faint);
  }
  .card {
    display: grid;
    place-items: center;
    padding: 0.7rem 0.95rem;
    gap: 0.45rem;
    border: 1px solid var(--rule);
    border-radius: 13px;
    background: var(--surface);
    font: 1.1rem/1.45 var(--serif);
    color: var(--ink);
    max-width: 320px;
    animation: appear 0.24s ease-out;
  }
  .card span {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    overflow-wrap: anywhere;
    max-width: 100%;
  }
  .card b {
    font: 720 0.89rem var(--sans);
    color: var(--hot);
    background: color-mix(in srgb, var(--hot) 12%, transparent);
    padding: 0.25rem 0.46rem;
    border-radius: 6px;
  }
  .card .truth {
    color: var(--green);
    background: var(--tint);
  }
  .card[aria-pressed="true"],
  button.card:hover {
    border-color: var(--accent);
  }
  .card small {
    font-size: 0.78rem;
  }
  .chosen {
    color: var(--accent);
  }
  .conflict,
  .bad {
    color: var(--red);
  }
  .good,
  .matching {
    color: var(--green);
  }
  .matching {
    background: var(--tint);
  }
  td,
  th {
    text-align: center;
    padding: 0.55rem;
    overflow-wrap: anywhere;
  }
  .controls {
    margin: 1rem 0;
    justify-content: center;
    gap: 1.3rem;
  }
  .controls button {
    font-size: 0.94rem;
    min-height: 40px;
  }
  aside {
    min-width: 0;
    background: var(--surface);
    border-radius: 16px;
    border: 1px solid var(--rule);
    padding: 1.4rem;
    align-self: start;
  }
  aside h2 {
    margin-top: 1rem;
    font-size: 1.6rem;
  }
  p {
    font-size: 0.93rem;
  }
  .formula {
    display: block;
    width: 100%;
    margin: 0.5rem 0;
    color: var(--text);
    font: 1.07rem var(--serif);
    overflow-wrap: anywhere;
  }
  .values {
    margin: 1rem 0;
  }
  .values button {
    font-size: 0.87rem;
    padding: 0.65rem;
    flex: auto;
    text-align: center;
  }
  .values b {
    color: var(--green);
    border-radius: 8px;
    padding: 0.5rem 0.85rem;
    background: var(--tint);
  }
  details {
    padding: 0.9rem 0 0;
    margin-top: 1rem;
  }
  summary {
    font-size: 0.87rem;
  }
  @keyframes appear {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      animation: none;
    }
  }
  @media (max-width: 850px) {
    .workspace {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.5rem;
    }
    .composer,
    aside {
      padding: 1rem;
    }
    .keys {
      gap: 0.3rem;
    }
    .keys button {
      width: 32px;
    }
    .keys select {
      flex: 1;
      min-width: 95px;
      font-size: 0.82rem;
    }
    .composer {
      margin-bottom: 1rem;
    }
    form input {
      flex-basis: 100%;
    }
    .card {
      padding: 0.5rem 0.6rem;
      max-width: min(70vw, 280px);
      font-size: 1rem;
    }
    .keys select {
      max-width: 100%;
    }
    .switch,
    .controls {
      gap: 0.65rem;
    }
    .switch button,
    .controls button,
    form button,
    form select {
      font-size: 0.84rem;
      padding: 0.6rem;
      gap: 0.35rem;
    }
    .controls button:not(.primary-button) {
      padding-inline: 0.1rem;
    }
    .board {
      max-height: 42vh;
      min-height: 160px;
    }
    .branch {
      padding-inline: 0.22rem;
    }
    .controls {
      justify-content: space-between;
    }
  }
</style>
