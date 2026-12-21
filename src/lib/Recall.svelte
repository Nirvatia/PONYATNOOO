<script lang="ts">
  import { untrack } from "svelte";
  import { tickets } from "./tickets";
  import { lessons, followup } from "./study";
  import { board } from "./study";
  import { shuffled } from "./exercises";
  let {
    id,
    exam,
    draft,
    onDraft,
    onRate,
    again,
    read,
  }: {
    id: number;
    exam: boolean;
    draft: string;
    onDraft: (value: string) => void;
    onRate: (success: boolean) => void;
    again: () => void;
    read: () => void;
  } = $props();
  const ticket = untrack(() => tickets[id - 1]),
    lesson = untrack(() => lessons[id - 1]);
  const question = untrack(() => followup(id));
  const extra = shuffled(
    board.filter((e) => e.ticket === 15 && e.id !== question.id),
  )[0];
  let previous = untrack(() => !!draft),
    writing = $state(false);
  let phase = $state(0),
    checked = $state<number[]>([]),
    show = $state(false),
    result = $state<boolean | null>(null);
  function step(n: number) {
    phase = n;
    window.scrollTo(0, 0);
  }
  function grade(success: boolean) {
    if (result !== null) return;
    result = success;
    onRate(success);
    step(3);
  }
</script>

<article class="reading">
  <div class="folio">
    {exam ? "Пробный экзамен" : "Чистый лист"} / Билет {String(id).padStart(
      2,
      "0",
    )}
  </div>
  <h1>{ticket.title}</h1>
  {#if phase === 0}
    <p>
      Ответьте вслух или запишите ход рассуждения. Можно пользоваться бумагой.
    </p>
    {#if previous && !writing}<button onclick={() => (writing = true)}>
        Вернуть сохранённый черновик
      </button>{/if}
    <textarea
      rows="9"
      value={previous && !writing ? "" : draft}
      aria-label="Ответ на билет"
      oninput={(e) => {
        writing = true;
        onDraft(e.currentTarget.value);
      }}
      placeholder="План, формулы, доказательство…"></textarea>
    <div class="row">
      <button class="primary-button" onclick={() => step(1)}>
        {exam ? "К дополнительным вопросам" : "Сверить ответ"} →
      </button>
      {#if draft}<button
          onclick={() => {
            if (confirm("Очистить черновик этого билета?")) onDraft("");
          }}
        >
          Очистить черновик
        </button>{/if}
    </div>
  {:else if phase === 1 && exam}
    <p class="folio">Дополнительные вопросы · тренировочные</p>
    <h2>{question.prompt}</h2>
    <p>И ещё задача у доски</p>
    <h2>{extra.prompt}</h2>
    <div class="row">
      <button class="primary-button" onclick={() => step(2)}>
        Сверить ответы →
      </button><button onclick={() => step(0)}>К черновику</button>
    </div>
  {:else if phase < 3}
    {#if draft && writing}<details>
        <summary>Мой ответ</summary>
        <p class="draft">{draft}</p>
      </details>{/if}
    <h2>Что удалось вспомнить?</h2>
    <p>
      Отметьте пункты, которые раскрыли без подсказки. Формулировки могут
      отличаться.
    </p>
    {#each [...lesson.plan, ...(exam ? [question.prompt, extra.prompt] : [])] as item, i}
      <label class="criterion">
        <input type="checkbox" value={i} bind:group={checked} />{item}
      </label>
      {#if exam && i >= lesson.plan.length}<details>
          <summary>Разбор вопроса</summary>
          <p>{i === lesson.plan.length ? question.answer : extra.answer}</p>
        </details>{/if}
    {/each}
    <details open>
      <summary>Короткий ответ</summary>
      <div class="study-content">{@html lesson.html}</div>
    </details>
    <button onclick={() => (show = !show)}>
      {show ? "Скрыть" : "Открыть"} подробный конспект
    </button>
    {#if show}<div class="study-content">{@html ticket.html}</div>{/if}
    <p class="folio">
      Самооценка · {checked.length} из {lesson.plan.length + (exam ? 2 : 0)} пунктов
    </p>
    <div class="row">
      <button class="primary-button" onclick={() => grade(true)}>
        Ответил сам
      </button><button onclick={() => grade(false)}>Нужно повторить</button>
    </div>
  {:else}
    <h2>{result ? "Ну вот, понятно!" : "Давайте ещё раз."}</h2>
    <p>
      {result
        ? "Самостоятельный ответ отмечен. Следующая дата есть в прогрессе."
        : "Билет вернулся в очередь на сегодня."}
    </p>
    <div class="row">
      <button class="primary-button" onclick={again}>
        {exam ? "Вытянуть другой билет" : "Ещё одна попытка"} →
      </button><button onclick={read}>К теории</button>
    </div>
  {/if}
</article>
