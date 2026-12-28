<script lang="ts">
  import { tick, untrack } from "svelte";
  import {
    ArrowLeft,
    ArrowRight,
    Check,
    ChevronDown,
    Lightbulb,
    List,
    RotateCcw,
    BookOpen,
  } from "lucide-svelte";
  import Bridges from "./Bridges.svelte";
  import { paths, type Attempt } from "./proofCourse";
  import { chapters, units } from "./functions";
  import { shuffled } from "./exercises";
  import { illustrated } from "./flow";
  import FunctionTrace from "./FunctionTrace.svelte";
  import SearchBuilder from "./SearchBuilder.svelte";
  import Diagonal from "./Diagonal.svelte";
  import ProofBuilder from "./ProofBuilder.svelte";

  let {
    index,
    done,
    go,
    complete,
    ticket,
    practice,
    proofs,
    today,
    open: showProofs,
    boardCount,
    lab,
  }: {
    index: number;
    done: string[];
    go: (index: number) => void;
    complete: (id: string) => void;
    ticket: (id: number) => void;
    practice: () => void;
    proofs: Record<string, Attempt>;
    today: string;
    open: (n: number) => void;
    boardCount: number;
    lab: () => void;
  } = $props();

  // The parent keys this view by the lesson ID, including back/forward navigation.
  const lesson = untrack(() => units[index]);
  const practicePaths = paths.filter((p) => p.after === lesson.id);
  const blind = [
    "step",
    "addition",
    "product",
    "recipe",
    "pred",
    "subtract",
    "power",
    "factorial",
    "division",
    "root",
  ].includes(lesson.id);
  let demonstrate = $state(false);
  let supported = $state(false);
  let nextPath = $derived(practicePaths.find((p) => !proofs[p.id]?.due));
  const demo = lesson.lab ?? illustrated[lesson.id];
  const checks = lesson.checks.map((q) => ({
    ...q,
    options: q.options && shuffled(q.options),
  }));
  const pad = (n: number) => String(n).padStart(2, "0");
  let open = $state(false);
  let position = $state(
    untrack(() => (done.includes(lesson.id) ? checks.length : 0)),
  );
  let input = $state("");
  let error = $state("");
  let hint = $state(false);
  let check = $derived(checks[position]);
  let firstMissing = $derived(units.findIndex((u) => !done.includes(u.id)));
  let question = $state<HTMLDivElement>();
  async function submit(value: string) {
    if (!check || !value.trim()) return;
    if (value.trim() !== check.answer) {
      supported = true;
      error = value;
      hint = true;
      return;
    }
    error = "";
    hint = false;
    input = "";
    position++;
    if (position === checks.length) complete(lesson.id);
    await tick();
    question?.focus({ preventScroll: true });
    question?.scrollIntoView({ block: "nearest" });
  }
</script>

<div class="course-head">
  <h1>Вычислимые функции</h1>
  <div class="count">
    <span>{done.length} из {units.length} уроков</span>
    <progress
      max={units.length}
      value={done.length}
      aria-label="Пройдено уроков"
    ></progress>
  </div>
</div>
<button class="proof-link" onclick={() => showProofs(-1)}>
  <BookOpen size={17} />Практикумы и контрольные
  <span>
    {Object.values(proofs).filter((a) => a.level === "solo").length} из {paths.length}
    самостоятельно
  </span>
  {#if Object.values(proofs).some((a) => a.due && a.due <= today)}<b>
      Пора повторить
    </b>{/if}<ArrowRight size={17} />
</button>
<button class="map" aria-expanded={open} onclick={() => (open = !open)}>
  <List size={18} /> Все уроки <ChevronDown size={16} />
</button>
<div class="course">
  <aside class={{ open }}>
    {#each chapters as chapter, i}
      <details open={i === lesson.group}>
        <summary>
          <span>{pad(i + 1)}</span>{chapter.title}<ChevronDown size={15} />
        </summary>
        {#each units as u, n}
          {#if u.group === i}
            <button
              aria-current={index === n ? "step" : undefined}
              onclick={() => {
                open = false;
                if (n !== index) go(n);
              }}
            >
              {#if done.includes(u.id)}<Check
                  size={16}
                  aria-label="Пройдено"
                />{:else}<span>{pad(n + 1)}</span>{/if}
              {u.title}
            </button>{/if}
        {/each}
      </details>
    {/each}
    <button class="jump" onclick={() => ticket(lesson.ticket)}>
      <BookOpen size={16} />К билету {lesson.ticket}
    </button>
    <button class="jump" onclick={lab}>
      Все схемы вычислений <ArrowRight size={16} />
    </button>
    {#if boardCount}<button class="jump" onclick={practice}>
        У доски · доступно {boardCount}
        <ArrowRight size={16} />
      </button>{:else}<p class="muted">
        Задачи у доски откроются по мере изучения тем.
      </p>{/if}
  </aside>
  <article>
    <div class="meta">
      Урок {pad(index + 1)} · {chapters[lesson.group].title}
      {#if done.includes(lesson.id)}<span>
          <Check size={15} /> Ознакомился
        </span>{/if}
    </div>
    {#if lesson.id === "list"}<div class="milestone">
        <strong>Теперь переходим от построений к теоремам</strong>
        <p>
          Проверьте, получается ли выбрать способ решения без названия темы.
        </p>
        <button onclick={() => showProofs(paths.length - 1)}>
          Итоговая работа <ArrowRight size={15} />
        </button>
      </div>{/if}
    <h2>{lesson.title}</h2>
    <p class="explain">{lesson.text}</p>
    <Bridges id={lesson.id} />
    {#if blind && check && !demonstrate}
      <button
        class="preview"
        onclick={() => {
          demonstrate = true;
          supported = true;
        }}
      >
        <Lightbulb size={17} /> Показать схему с решением
      </button>
    {:else}
      {#if !demo || ["first-proof", "notation", "addition", "sign", "mu", "stuck", "division"].includes(lesson.id)}
        <div class="flow">
          {#each lesson.example.split(" / ") as line}
            <div>
              {#each line.split(" → ") as part, i}
                {#if i}<ArrowRight size={19} />{/if}
                <span>{part}</span>
              {/each}
            </div>
          {/each}
        </div>
      {/if}
      {#if demo}<FunctionTrace op={demo} lesson={lesson.id} />{/if}
    {/if}
    {#if lesson.id === "diagonal"}<Diagonal />{/if}
    <section>
      {#each checks.slice(0, position) as q}
        <div class="passed">
          <Check size={17} />
          <div>{q.prompt} <b>{q.answer}</b></div>
        </div>
      {/each}
      <div bind:this={question} tabindex="-1" aria-live="polite">
        {#if check}
          <div class="meta">
            Попробуйте сами {checks.length > 1
              ? "· " + (position + 1) + " из " + checks.length
              : ""}
          </div>
          <h3>{check.prompt}</h3>
          {#if check.options}
            <div class="choices">
              {#each check.options as option}
                <button
                  class={{ miss: error === option }}
                  onclick={() => submit(option)}
                >
                  {option}
                </button>
              {/each}
            </div>
          {:else}
            <form
              onsubmit={(e) => {
                e.preventDefault();
                submit(input);
              }}
            >
              <input
                aria-label="Ваш ответ"
                placeholder="Число"
                inputmode="numeric"
                autocomplete="off"
                bind:value={input}
                oninput={() => (error = "")}
              />
              <button class="primary-button" disabled={!input.trim()}>
                Проверить
              </button>
            </form>
          {/if}
          {#if hint}<p class="hint">
              <Lightbulb size={18} /><span>
                {error ? "Пока не получилось. " : ""}{check.hint}
              </span>
            </p>
          {:else}<button
              class="help"
              onclick={() => {
                hint = true;
                supported = true;
              }}
            >
              <Lightbulb size={16} /> Подсказка
            </button>{/if}
        {:else}
          <div class="meta">
            <Check size={17} />
            {supported
              ? "Разобрали с помощью"
              : done.length === units.length
                ? "Все уроки изучены"
                : "Ознакомились с примером"}
          </div>
          <p class="explain">{lesson.conclusion}</p>
          {#if practicePaths.length}
            <div class="milestone">
              <strong>
                {lesson.id === "total"
                  ? "Практика ОРФ · от гарантии до опровержения"
                  : lesson.id === "exclusive"
                    ? "Проверка перед теоремами"
                    : "Теперь самостоятельно"}
              </strong>
              {#each practicePaths as path}
                <button
                  class={{ suggested: nextPath === path }}
                  onclick={() => showProofs(paths.indexOf(path))}
                >
                  {path.title}
                  {#if proofs[path.id]?.level === "solo"}<Check
                      size={17}
                    />{:else}<ArrowRight size={17} />{/if}
                </button>
              {/each}
            </div>{/if}
          <div class="choices">
            {#if index < units.length - 1}
              <button
                class={{ "primary-button": !nextPath }}
                onclick={() => go(index + 1)}
              >
                Следующий урок <ArrowRight size={18} />
              </button>
            {:else if firstMissing >= 0}
              <button class="primary-button" onclick={() => go(firstMissing)}>
                К пропущенному уроку <ArrowRight size={18} />
              </button>
            {:else}
              <button
                class="primary-button"
                onclick={boardCount ? practice : () => showProofs(-1)}
              >
                {boardCount ? "Решать у доски" : "К практикумам"}
                <ArrowRight size={18} />
              </button>
            {/if}
            <button
              class="help"
              onclick={() => {
                position = 0;
                demonstrate = false;
                supported = false;
                error = "";
                hint = false;
                input = "";
              }}
            >
              <RotateCcw size={15} /> Повторить
            </button>
          </div>
        {/if}
      </div>
    </section>
    {#if !check && index >= 11 && index <= 21}<ProofBuilder {index} />{/if}
    {#if !check && index >= 27 && index <= 33}<SearchBuilder {index} />{/if}
    <div class="footer">
      <button disabled={index === 0} onclick={() => go(index - 1)}>
        <ArrowLeft size={16} /> Назад
      </button>
      <button onclick={() => ticket(lesson.ticket)}>
        Билет {lesson.ticket}
      </button>
      {#if index < units.length - 1}<button onclick={() => go(index + 1)}>
          {check && !done.includes(lesson.id) ? "Пропустить" : "Далее"}
          <ArrowRight size={16} />
        </button>
      {:else}<button onclick={boardCount ? practice : () => showProofs(-1)}>
          К практике <ArrowRight size={16} />
        </button>{/if}
    </div>
  </article>
</div>

<style>
  .preview {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.65rem 0;
  }
  .milestone {
    display: grid;
    gap: 0.65rem;
    padding: 1.15rem;
    border-radius: 12px;
    background: var(--soft);
    border: 1px solid var(--rule);
    margin: 1rem 0;
  }
  .milestone button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding-top: 0.7rem;
    border-top: 1px solid var(--rule);
  }
  .milestone button.suggested {
    background: var(--accent);
    color: var(--onaccent);
    padding: 0.75rem 0.9rem;
    border-radius: 10px;
  }
  .milestone p {
    margin: 0;
  }

  .course-head,
  .footer,
  .meta,
  .map,
  .choices,
  form,
  .flow,
  .help,
  .passed,
  .hint {
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }
  .course-head,
  .footer {
    justify-content: space-between;
    flex-wrap: wrap;
  }
  .course-head {
    padding-bottom: 1.75rem;
    border-bottom: 1px solid var(--rule);
  }
  .count {
    display: grid;
    gap: 0.45rem;
    font-size: 0.88rem;
    color: var(--muted);
  }
  progress {
    width: 190px;
    height: 5px;
    border: none;
    appearance: none;
    border-radius: 3px;
    overflow: hidden;
    background: var(--rule);
  }
  progress::-webkit-progress-bar {
    background: var(--rule);
  }
  progress::-webkit-progress-value {
    background: var(--green);
  }
  progress::-moz-progress-bar {
    background: var(--green);
  }
  .course {
    display: grid;
    grid-template-columns: minmax(255px, 28%) minmax(0, 1fr);
    gap: 6%;
    padding-top: 2rem;
  }
  aside {
    position: sticky;
    top: 1rem;
    align-self: start;
    max-height: calc(100dvh - 2rem);
    overflow: auto;
    scrollbar-width: thin;
  }
  article {
    max-width: 730px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  aside details {
    padding: 0.6rem 0;
    border-top: 0;
    border-bottom: 1px solid var(--rule);
  }
  aside summary,
  aside button {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    width: 100%;
    padding: 0.55rem 0.65rem;
    color: var(--muted);
    font-size: 0.92rem;
    list-style: none;
  }
  aside summary::-webkit-details-marker {
    display: none;
  }
  aside summary {
    font-weight: 750;
    color: var(--ink);
    margin: 0;
  }
  aside details[open] summary {
    margin-bottom: 0.4rem;
  }
  aside span,
  aside button :global(svg) {
    font-size: 0.8rem;
    min-width: 1.35rem;
    font-variant-numeric: tabular-nums;
    color: var(--faint);
  }
  aside button :global(svg) {
    color: var(--green);
  }
  aside summary :global(svg) {
    margin-left: auto;
  }
  aside details[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  aside button {
    font-size: 0.87rem;
    border-radius: 8px;
  }
  aside button:hover {
    background: var(--surface);
  }
  aside button[aria-current] {
    background: var(--tint);
    color: var(--green);
  }
  aside .jump {
    color: var(--accent);
    margin-top: 0.6rem;
  }
  .meta {
    font-size: 0.86rem;
    font-weight: 700;
    color: var(--green);
    flex-wrap: wrap;
  }
  .meta span {
    margin-left: auto;
  }
  h2 {
    margin-top: 0.7rem;
    font-size: clamp(1.95rem, 3vw, 2.7rem);
  }
  .explain {
    font: 400 1.24rem/1.6 var(--serif);
    margin: 0.8rem 0 1.15rem;
  }
  .flow {
    background: var(--tint);
    padding: 1.4rem;
    border-radius: 14px;
    justify-content: center;
    flex-wrap: wrap;
    color: var(--green);
    font: 400 1.33rem/1.45 var(--serif);
  }
  .flow div {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    width: 100%;
    gap: inherit;
  }
  .flow span {
    color: var(--ink);
    text-align: center;
  }
  section {
    border: 1px solid var(--rule);
    border-radius: 16px;
    background: var(--surface);
    padding: clamp(1rem, 2.5vw, 1.8rem);
    margin: 1.25rem 0;
  }
  [tabindex] {
    outline: none;
  }
  section h3 {
    margin: 0.6rem 0 1.1rem;
    font: 680 1.13rem/1.45 var(--sans);
    letter-spacing: -0.02em;
  }
  .choices,
  form {
    flex-wrap: wrap;
  }
  input,
  .choices button:not(.primary-button, .help) {
    font-size: 1rem;
    color: var(--ink);
    border: 1px solid var(--rule);
    border-radius: 9px;
    background: var(--bg);
    padding: 0.8rem 1rem;
  }
  .choices button:hover:enabled:not(.primary-button, .help) {
    border-color: var(--accent);
  }
  .choices button.miss:not(.primary-button, .help) {
    border-color: var(--red);
  }
  input {
    min-width: 0;
    width: 8rem;
    flex: 1;
    max-width: 14rem;
  }
  .help,
  .hint {
    color: var(--muted);
    font-size: 0.9rem;
    margin: 1.1rem 0 0;
  }
  .hint {
    color: var(--hot);
    align-items: baseline;
  }
  .choices .help {
    margin: 0;
  }
  .passed {
    color: var(--muted);
    padding-bottom: 0.9rem;
    margin-bottom: 1rem;
    border-bottom: 1px solid var(--rule);
    font-size: 0.94rem;
  }
  .passed b,
  .passed :global(svg) {
    color: var(--green);
  }
  .footer {
    margin-top: 1.65rem;
    font-size: 0.9rem;
  }
  .map {
    display: none;
  }
  @media (max-width: 850px) {
    .course {
      display: block;
      padding-top: 1rem;
    }
    .course-head {
      padding-bottom: 1rem;
    }
    .course-head h1 {
      font-size: 1.8rem;
    }
    .count {
      display: flex;
      align-items: center;
      width: 100%;
    }
    progress {
      flex: 1;
    }
    .map {
      display: flex;
      padding-top: 0.9rem;
      font-size: 0.92rem;
    }
    aside {
      display: none;
      position: static;
      max-height: none;
      margin-bottom: 1.5rem;
    }
    aside.open {
      display: block;
    }
    .flow {
      font-size: 1.16rem;
      padding: 1rem;
      gap: 0.45rem;
    }
    form .primary-button {
      padding-inline: 0.85rem;
    }
    .explain {
      font-size: 1.14rem;
    }
    .footer {
      gap: 0.4rem;
    }
  }
</style>
