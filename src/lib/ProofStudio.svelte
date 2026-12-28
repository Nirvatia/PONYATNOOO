<script lang="ts">
  import { tick, untrack } from "svelte";
  import {
    ArrowLeft,
    ArrowRight,
    Check,
    Lightbulb,
    RotateCcw,
    BookOpen,
    PencilLine,
  } from "lucide-svelte";
  import {
    paths,
    tracks,
    initialAttempt,
    challenge,
    advance,
    retry,
    finishStep,
    type Attempt,
  } from "./proofCourse";
  import FormulaTable from "./FormulaTable.svelte";
  import { compareFormula } from "./formula";
  import { units } from "./functions";
  import { localDay } from "./progress";
  let {
    index,
    records,
    done,
    today,
    open,
    update,
    lesson,
    back,
  }: {
    index: number;
    records: Record<string, Attempt>;
    done: string[];
    today: string;
    open: (n: number) => void;
    update: (key: string, a: Attempt, completed: boolean) => void;
    lesson: (n: number) => void;
    back: () => void;
  } = $props();
  const pos = untrack(() => index);
  const path = paths[pos];
  const course = tracks[pos];
  const unit = (id: string) => units.findIndex((u) => u.id === id);
  const count = path ? finishStep(pos) : 0;
  const levels = {
    read: "Ознакомился",
    help: "Решил с помощью",
    solo: "Решил самостоятельно",
  };
  const stages = [
    "Разбор",
    "Найти ошибку",
    "Заполнить пропуск",
    "Построить",
    "Без образца",
  ];
  let a = $derived(records[path?.id] ?? initialAttempt());
  let step = $derived(a.step);
  let final = $derived(!course || step === 4);
  let problem = $derived(
    path && final && step < count
      ? challenge(pos, a.variant, course ? 0 : step)
      : null,
  );
  let form = $derived(
    course && step === 2
      ? [course.fill[1]]
      : course && step === 3
        ? course.build[1]
        : [],
  );
  let feedback = $state(""),
    ok = $state(false),
    checks = $state<boolean[]>([]);
  const routes = [
    [
      "Есть готовые функции",
      "Попробуйте разобрать выражение снаружи внутрь. Какое действие последнее? Что передать на каждый его вход? Если все части уже ПРФ, достаточно суперпозиции.",
      "compose",
    ],
    [
      "Нужно повторять",
      "Сначала поставьте 0 вместо числа повторов. Затем сравните ответы при k и k + 1. Замените уже вычисленную часть буквой z. Докажите переход для любого k.",
      "repeat",
    ],
    [
      "Ответ зависит от условия",
      "Если обе ветви всюду определены, превратите условие в 0 или 1 и включайте нужное слагаемое. Если нужен пропуск, одного умножения на ноль недостаточно.",
      "cases",
    ],
    [
      "Нужен обратный результат",
      "Назовите предполагаемый ответ y. Каким действием можно его проверить? Получите равенство с целью. Минимизация вернёт первый подходящий y, если успеют закончиться все пробы до него.",
      "inverse",
    ],
    [
      "Нужен пропуск",
      "Постройте поиск, который при выполненном условии сразу вернёт 0, а иначе будет идти вечно. Прибавьте его результат к нужному значению.",
      "guard",
    ],
    [
      "Нужна тотальность",
      "Если получена ПРФ, достаточно объяснить её тотальность. Для поиска укажите кандидата для произвольного входа и докажите, что перебор не застрянет до совпадения.",
      "witness",
    ],
  ];
  let method = $state(0);
  let cursor = $state(0),
    editor = $state<HTMLTextAreaElement>();
  let errors = $state<string[]>([]);
  const due = $derived(
    paths.filter((p) => records[p.id]?.due && records[p.id].due <= today),
  );
  const independent = $derived(
    paths.filter((p) => records[p.id]?.level === "solo").length,
  );
  function save(patch: Partial<Attempt>) {
    update(path.id, { ...a, ...patch }, false);
  }
  function assist() {
    save({ assisted: true, hint: true });
  }
  function field(i: number, v: string) {
    const fields = [...a.fields];
    fields[i] = v;
    save({ fields });
    errors = [];
    ok = false;
    feedback = "";
  }
  function reset() {
    ok = false;
    feedback = "";
    errors = [];
    checks = [];
    cursor = 0;
    window.scrollTo(0, 0);
  }
  function next() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const result = advance(pos, a, localDay(tomorrow));
    update(path.id, result, result.step === count);
    reset();
  }
  function restart(only: boolean) {
    update(path.id, retry(a, only), false);
    reset();
  }
  function attempt() {
    const wrong =
      step === 1 ? a.fields[0]?.trim() !== course.mistake[1] : false;
    errors = form.map((f, i) =>
      compareFormula(f, a.fields[i] ?? "", path.id === "compose"),
    );
    ok = !wrong && !errors.some(Boolean);
    feedback = wrong
      ? "Подставьте числа именно в ошибочную запись. Нужен её результат."
      : ok
        ? step === 1
          ? course.mistake[2]
          : step === 2
            ? course.fill[2]
            : course.build[2]
        : "Исправьте отмеченные строки. Один контрпример уже опровергает формулу.";
    save({ attempts: a.attempts + 1, assisted: a.assisted || !ok });
  }
  async function insert(s: string) {
    if (!editor) return;
    const start = editor.selectionStart;
    const text = a.text.slice(0, start) + s + a.text.slice(editor.selectionEnd);
    if (text.length > 4000) return;
    save({ text });
    await tick();
    editor.focus();
    editor.setSelectionRange(start + s.length, start + s.length);
  }
  async function symbol(s: string) {
    const el = document.getElementById(
      "expr-" + cursor,
    ) as HTMLInputElement | null;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const v =
      el.value.slice(0, start) + s + el.value.slice(el.selectionEnd ?? start);
    if (v.length > 96) return;
    field(cursor, v);
    await tick();
    el.focus();
    el.setSelectionRange(start + s.length, start + s.length);
  }
  function reveal(giveUp = false) {
    save({
      revealed: true,
      assisted: a.assisted || giveUp,
      attempts: a.attempts + 1,
    });
  }
</script>

<div class="studio">
  {#if !path}
    <button class="return" onclick={back}>
      <ArrowLeft size={17} />К урокам
    </button>
    <div class="top">
      <div>
        <div class="eyebrow">Вычислимые функции</div>
        <h1>Доказательства</h1>
      </div>
      <div class="score">
        <strong>{independent} / {paths.length}</strong> самостоятельно
      </div>
    </div>
    <p class="lead">
      От разбора до чистого листа. Сначала найдите ошибку, затем восстановите
      формулу и соберите своё решение. В конце останется только условие.
    </p>
    {#if !done.includes("notation")}<button
        class="return"
        onclick={() => lesson(0)}
      >
        Начинаю с нуля · открыть урок 1 <ArrowRight size={16} />
      </button>{/if}
    <details class="guide">
      <summary>Как выбрать способ доказательства?</summary>
      <p>Посмотрите на условие. Какую особенность вы заметили?</p>
      <div class="keys">
        {#each routes as item, i}<button
            aria-pressed={i === method}
            onclick={() => (method = i)}
          >
            {item[0]}
          </button>{/each}
      </div>
      <p>{routes[method][1]}</p>
      <button
        onclick={() => open(paths.findIndex((p) => p.id === routes[method][2]))}
      >
        Разобрать пример <ArrowRight size={16} />
      </button>
    </details>
    {#if due.length}<div class="review">
        <strong>Пора повторить с другим условием</strong>
        {#each due as p}<button onclick={() => open(paths.indexOf(p))}>
            {p.title}
            <ArrowRight size={16} />
          </button>{/each}
      </div>{/if}
    {#each ["ПРФ", "ЧРФ", "ОРФ", "Проверка без образца"] as title, group}
      <h2>{title}</h2>
      <div class="grid">
        {#each paths as item, i}
          {#if "topic" in item ? item.topic === title : group === 3}
            <button class="tile" onclick={() => open(i)}>
              <span class="over">
                {done.includes(item.after) ? "После урока" : "Сначала урок"}
                {unit(item.after) + 1} · {"topic" in item
                  ? "5 этапов"
                  : item.questions.length + " задания"}
              </span>
              <strong>{item.title}</strong>
              <span class={{ green: records[item.id]?.level === "solo" }}>
                {#if records[item.id]?.due && records[item.id].due <= today}Повторить
                  сегодня{:else if records[item.id] && records[item.id].step < finishStep(i)}Продолжить
                  · {records[item.id].step + 1} из {finishStep(
                    i,
                  )}{:else if records[item.id]}{levels[
                    records[item.id].level
                  ]}{:else}{done.includes(item.after)
                    ? "Начать"
                    : "Посмотреть"}{/if}<ArrowRight size={16} />
              </span>
            </button>
          {/if}
        {/each}
      </div>
    {/each}
    <p class="muted">
      Уроки сохраняются отдельно. В зачёт самостоятельных решений идут работы
      без подсказок и исправлений, которые вы сверили по всем критериям. На
      следующий день появится новый вариант.
    </p>
  {:else}
    <div class="row">
      <button class="return" onclick={() => open(-1)}>
        <ArrowLeft size={17} />Все доказательства
      </button>
      <button class="return" onclick={() => lesson(unit(path.after))}>
        <BookOpen size={16} />Урок {unit(path.after) + 1}
      </button>
    </div>
    <div class="eyebrow">
      {course ? course.topic : "Проверка знаний"} · Вариант {a.variant + 1}
    </div>
    <h1>{path.title}</h1>
    <div class="strip" aria-label="Этапы">
      {#each Array(count) as _, i}
        <div class={{ active: step === i, passed: step > i }}>
          {step > i ? "✓" : i + 1}<span>
            {course ? stages[i] : "Задача " + (i + 1)}
          </span>
        </div>
      {/each}
    </div>
    {#if step >= count}
      <div class="paper">
        <div class="eyebrow">Работа завершена</div>
        <h2>{levels[a.level]}</h2>
        <p>
          {a.level === "help"
            ? "В этой работе были подсказки или исправления. Закрепите навык на другом условии."
            : "Вы сверили доказательство с критериями. Через день проверьте, получится ли воспроизвести идею на новом условии."}
        </p>
        {#if a.submissions.length}
          <details class="archive">
            <summary>Мои решения · {a.submissions.length}</summary>
            {#each a.submissions as text, j}
              <h3>{challenge(pos, a.variant, j).prompt}</h3>
              <p>{text}</p>
            {/each}
            <small>
              Здесь хранится текущий вариант. При запуске следующего решения
              обновятся.
            </small>
          </details>{/if}
        <div class="actions">
          <button class="primary-button" onclick={() => restart(!!course)}>
            <RotateCcw size={17} />Другой вариант
          </button>
          {#if course}<button onclick={() => restart(false)}>
              С начала разбора
            </button>{/if}
        </div>
      </div>
      {#if paths[pos + 1]?.after === path.after}<button
          class="primary-button"
          onclick={() => open(pos + 1)}
        >
          {paths[pos + 1].title}<ArrowRight size={18} />
        </button>
      {:else if path.id === "guard"}<button
          class="primary-button"
          onclick={() => open(paths.findIndex((p) => p.id === "chrf"))}
        >
          Контрольная · ЧРФ <ArrowRight size={18} />
        </button>
      {:else if path.id === "blocked"}<button
          class="primary-button"
          onclick={() => open(paths.findIndex((p) => p.id === "orf"))}
        >
          Контрольная · ОРФ <ArrowRight size={18} />
        </button>
      {:else if path.id === "chrf"}<button
          class="primary-button"
          onclick={() => open(paths.length - 1)}
        >
          Итоговая работа <ArrowRight size={18} />
        </button>{/if}
      <button class="return" onclick={() => lesson(unit(path.after) + 1)}>
        Дальше по курсу <ArrowRight size={16} />
      </button>
    {:else}
      {#if !done.includes(path.after)}<p class="notice">
          Этот раздел опирается на урок {unit(path.after) + 1}.
          <button onclick={() => lesson(unit(path.after))}>
            Открыть объяснение
          </button>
        </p>{/if}
      <div class="paper">
        <div class="row">
          <span class="eyebrow">
            {course ? stages[step] : "Задача " + (step + 1) + " из " + count}
          </span>
          {#if a.assisted}<span class="assisted">С помощью</span>{/if}
        </div>
        {#if course && step === 0}
          <h2>{course.demo[0]}</h2>
          <ol>
            {#each course.demo.slice(1) as line}<li>{line}</li>{/each}
          </ol>
          <button class="primary-button" onclick={next}>
            Разобрать ошибку <ArrowRight size={17} />
          </button>
        {:else if course && step < 4}
          <h2>
            {step === 1
              ? course.mistake[0]
              : step === 2
                ? course.fill[0]
                : course.build[0]}
          </h2>
          <form
            onsubmit={(e) => {
              e.preventDefault();
              if (!ok) attempt();
            }}
          >
            {#if step === 1}
              <label>
                Ваш ответ<input
                  aria-label="Ваш ответ"
                  inputmode="numeric"
                  maxlength="6"
                  value={a.fields[0] ?? ""}
                  oninput={(e) => field(0, e.currentTarget.value)}
                  placeholder="Число"
                  required
                />
              </label>
            {:else}
              {#each form as line, i}
                <label>
                  {line.label} =
                  <input
                    id={"expr-" + i}
                    autocomplete="off"
                    spellcheck="false"
                    maxlength="96"
                    value={a.fields[i] ?? ""}
                    onfocus={() => (cursor = i)}
                    oninput={(e) => field(i, e.currentTarget.value)}
                    required
                    placeholder="Правая часть"
                  />
                </label>
                {#if feedback && (line.previous || line.image)}<FormulaTable
                    item={line}
                    value={a.fields[i]}
                  />{/if}
                {#if errors[i]}<p class="error">{errors[i]}</p>{/if}
              {/each}
              <div class="keys">
                {#each [...(form[cursor]?.vars ?? ""), ...(course.id === "compose" ? ["p(", "O()", ")"] : ["+", "·", "∸", "(", ")", "p("])] as s}<button
                    type="button"
                    onclick={() => symbol(s)}
                  >
                    {s}
                  </button>{/each}
              </div>
              <details>
                <summary>Как вводить формулы</summary>
                <p>
                  Введите только правую часть. Буква входа означает проекцию. {course.id ===
                  "compose"
                    ? "Например, p(x) или e₂³(x,y,z). Ноль без входов записывается O()."
                    : "Пишите 2*x или 2·x, x^2, x ∸ y или D(x,y). Поддерживаются p, d, sg, Z, E, M и s. Обычный минус здесь не используется."}
                </p>
              </details>
            {/if}
            {#if feedback}<div class={["callout", { bad: !ok }]} role="status">
                {#if ok && form.length}<b>На проверенных входах совпало.</b>
                  Сравните с обоснованием.<br />
                {/if}{feedback}
              </div>{/if}
            <div class="actions">
              {#if ok}<button
                  type="button"
                  class="primary-button"
                  onclick={next}
                >
                  Дальше <ArrowRight size={17} />
                </button>
              {:else}<button class="primary-button" type="submit">
                  Проверить <Check size={17} />
                </button>
                {#if !a.hint}<button type="button" onclick={assist}>
                    <Lightbulb size={17} />Разобрать шаг
                  </button>{/if}{/if}
            </div>
          </form>
          {#if a.hint && !ok}<div class="callout">
              {step === 1
                ? course.mistake[2]
                : step === 2
                  ? course.fill[2]
                  : course.build[2]}
              <p>
                {step === 1
                  ? course.mistake[1]
                  : form.map((f) => f.label + " = " + f.sample).join(" · ")}
              </p>
            </div>{/if}
        {:else if problem}
          <h2>{problem.prompt}</h2>
          <label class="write">
            Ваше доказательство
            <textarea
              bind:this={editor}
              readonly={a.revealed}
              value={a.text}
              oninput={(e) => save({ text: e.currentTarget.value })}
              maxlength="4000"
              rows="6"
              placeholder="Запишите построение и объясните, почему оно работает на всех входах."
            ></textarea>
          </label>
          {#if !a.revealed}
            <div class="keys">
              {#each ["∸", "·", "↑", "↓", "μ", "₁", "₂", "₃", "₄", "≤", "≥", "≠", "⇒", "²", "³"] as s}<button
                  onclick={() => insert(s)}
                >
                  {s}
                </button>{/each}
            </div>
            <p class="muted">
              Черновик сохраняется в этом браузере. После сдачи вы сами сверите
              аргументы с критериями. Любая корректная запись подходит.
            </p>
            {#if a.hint}<div class="callout">{problem.hint}</div>{/if}
            <div class="actions">
              <button
                class="primary-button"
                disabled={!a.text.trim()}
                onclick={() => reveal()}
              >
                Сверить решение <ArrowRight size={17} />
              </button>
              {#if !a.hint}<button onclick={assist}>
                  <Lightbulb size={17} />Подсказка
                </button>{/if}
              <button onclick={() => reveal(true)}>Показать разбор</button>
            </div>
          {:else}
            <h3>Один из способов</h3>
            {#each problem.solution as line}<p>{line}</p>{/each}
            <h3>Что есть в вашем решении?</h3>
            {#each problem.criteria as line, i}
              <label class="criterion">
                <input
                  type="checkbox"
                  checked={checks[i] ?? false}
                  onchange={(e) => (checks[i] = e.currentTarget.checked)}
                />{line}
              </label>
            {/each}
            <div class="actions">
              <button
                class="primary-button"
                disabled={!a.text.trim() ||
                  !problem.criteria.every((_, i) => checks[i])}
                onclick={next}
              >
                {step + 1 === count ? "Завершить" : "Следующая задача"}
                <Check size={17} />
              </button>
              <button
                onclick={() => {
                  save({ revealed: false, assisted: true });
                  checks = [];
                }}
              >
                Доработать с помощью
              </button>
            </div>
          {/if}
        {/if}
      </div>
      {#if path.id !== "mixed" && step > 0}<button
          class="return"
          onclick={() => restart(false)}
        >
          <RotateCcw size={15} />Начать заново с другим вариантом
        </button>{/if}
    {/if}
  {/if}
</div>

<style>
  .studio {
    max-width: 860px;
    margin: auto;
    overflow-wrap: anywhere;
  }
  .top,
  .row,
  .actions,
  .keys,
  .return,
  .tile span,
  .actions button,
  .strip {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
  }
  .top,
  .row,
  .tile span {
    justify-content: space-between;
  }
  .return {
    margin: 1rem 0 1.7rem;
  }
  h1 {
    font-size: clamp(2rem, 4vw, 2.95rem);
    line-height: 1.15;
    margin: 0.4rem 0 1rem;
  }
  h2 {
    font-size: 1.6rem;
    line-height: 1.32;
    margin: 1.7rem 0 0.85rem;
  }
  h3 {
    margin: 1.4rem 0 0.5rem;
  }
  .lead,
  li,
  .paper p:not(.muted, .error),
  .callout {
    font: 400 1.18rem/1.6 var(--serif);
  }
  .lead {
    max-width: 64ch;
  }
  .score {
    color: var(--green);
    display: grid;
    font-size: 0.89rem;
  }
  .score strong {
    font: 400 2rem var(--serif);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 235px), 1fr));
    gap: 0.75rem;
  }
  .tile,
  .paper,
  .review {
    padding: 1.2rem;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 16px;
  }
  .tile {
    display: grid;
    gap: 0.7rem;
    grid-template-rows: auto 1fr auto;
  }
  .tile:hover {
    border-color: var(--accent);
  }
  .tile span {
    font-size: 0.84rem;
  }
  .tile strong {
    color: var(--ink);
    font: 500 1.2rem/1.35 var(--serif);
  }
  .over,
  .muted,
  .strip {
    color: var(--muted);
  }
  .review {
    display: grid;
    gap: 0.7rem;
    border-color: var(--green);
  }
  .green,
  .passed,
  .review strong {
    color: var(--green);
  }
  .strip {
    gap: 4px;
    margin: 1.4rem 0 0.4rem;
    flex-wrap: nowrap;
  }
  .strip div {
    flex: 1;
    padding: 0.55rem 0.1rem;
    border-top: 3px solid var(--rule);
    font-size: 0.87rem;
    font-weight: 650;
  }
  .strip .active {
    border-color: var(--accent);
    color: var(--accent);
  }
  .strip .passed {
    border-color: var(--green);
  }
  .strip span {
    margin-left: 0.5rem;
  }
  .paper {
    max-width: 790px;
    margin: 1rem auto 1.5rem;
    padding: clamp(1.05rem, 3vw, 2.1rem);
  }
  .studio:has(.paper) {
    max-width: 790px;
  }
  .paper h2 {
    margin: 0.75rem 0 1.4rem;
    font-size: clamp(1.3rem, 2.3vw, 1.58rem);
    font-weight: 400;
  }
  ol {
    list-style: none;
    padding: 0;
    counter-reset: lines;
  }
  li {
    padding: 0.95rem 0 0.95rem 2.8rem;
    border-top: 1px solid var(--rule);
    position: relative;
  }
  li:before {
    counter-increment: lines;
    content: counter(lines);
    position: absolute;
    left: 0;
    top: 1rem;
    color: var(--green);
    background: var(--tint);
    border-radius: 50%;
    width: 1.9rem;
    text-align: center;
    font: 700 0.93rem/1.9rem var(--sans);
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin: 0.9rem 0;
    color: var(--ink);
    font: 400 1.15rem/1.45 var(--serif);
    flex-wrap: wrap;
  }
  input:not([type="checkbox"]),
  textarea {
    flex: 1;
    min-width: min(100%, 165px);
    background: var(--bg);
    border: 1px solid var(--rule);
    padding: 0.75rem;
    border-radius: 10px;
    font: 400 1.13rem/1.55 var(--serif);
  }
  textarea {
    width: 100%;
    resize: vertical;
    display: block;
    margin-top: 0.7rem;
  }
  .write {
    display: block;
  }
  .keys {
    gap: 0.4rem;
  }
  .keys button {
    min-width: 2.2rem;
    background: var(--soft);
    border: 1px solid var(--rule);
    font: 400 1.1rem var(--serif);
    text-align: center;
    padding: 0.3rem 0.6rem;
    border-radius: 7px;
  }
  .actions {
    margin-top: 1.4rem;
    gap: 1.2rem;
  }
  .muted,
  .assisted,
  summary,
  .notice {
    font-size: 0.9rem;
  }
  details {
    margin-top: 1rem;
  }
  summary {
    color: var(--accent);
  }
  .callout {
    border-left: 3px solid var(--green);
    margin: 1rem 0;
    background: var(--tint);
    padding: 0.9rem 1rem;
  }
  .callout.bad {
    border-color: var(--red);
    background: var(--soft);
  }
  .error {
    color: var(--red);
  }
  .assisted,
  .notice {
    color: var(--hot);
  }
  .guide {
    padding: 1rem 1.25rem;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 14px;
    margin: 1rem 0;
  }
  .guide summary {
    font-weight: 700;
    font-size: 1rem;
  }
  .guide .keys button {
    font: 600 0.92rem/1.45 var(--sans);
    padding: 0.5rem 0.75rem;
  }
  .guide .keys button[aria-pressed="true"] {
    background: var(--accent);
    color: var(--onaccent);
  }
  .archive p {
    white-space: pre-wrap;
  }
  .criterion {
    align-items: flex-start;
    flex-wrap: nowrap;
    cursor: pointer;
    font: 500 1rem/1.6 var(--sans);
  }
  input[type="checkbox"] {
    width: 1.1rem;
    height: 1.1rem;
    flex: none;
    margin: 0.25rem 0 0;
    accent-color: var(--green);
  }
  @media (max-width: 730px) {
    .strip span {
      display: none;
    }
    .return {
      margin: 0.45rem 0;
    }
    .strip {
      margin-top: 1rem;
    }
    .paper {
      margin-top: 0.45rem;
    }
    .top {
      gap: 0;
    }
    .score {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .score strong {
      font-size: 1.45rem;
    }
  }
</style>
