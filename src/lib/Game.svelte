<script lang="ts">
  import { tick, untrack } from "svelte";
  import {
    ArrowLeft,
    ArrowRight,
    Check,
    ChevronRight,
    CircleCheck,
    RotateCcw,
    Undo2,
    X,
    Eye,
    Sparkles,
  } from "lucide-svelte";
  import { checkProof, modes, shuffled, type Exercise } from "./exercises";
  import { tickets } from "./tickets";
  import { renderInline } from "./markdown";

  let {
    queue,
    onResult,
    onClose,
    onRestart,
  }: {
    queue: Exercise[];
    onResult: (exercise: Exercise, correct: boolean) => void;
    onClose: () => void;
    onRestart: () => void;
  } = $props();
  let index = $state(0);
  let solved = $state(0);
  let feedback = $state<boolean | null>(null);
  let revealed = $state(false);
  let choice = $state("");
  let input = $state("");
  let copyArea = $state<HTMLTextAreaElement>();
  let pool = $state<string[]>([]);
  let selected = $state<string[]>([]);
  let options = $state<string[]>([]);
  let finished = $state(false);
  let hinted = $state(false);
  let help = $state(false);
  let current = $derived(queue[index]);
  let ticket = $derived(
    current && tickets.find((t) => t.id === current.ticket),
  );
  let mode = $derived(current && modes.find((m) => m.id === current.mode));
  let percent = $derived(
    queue.length
      ? Math.round(((index + Number(feedback !== null)) / queue.length) * 100)
      : 0,
  );

  function prepare(exercise: Exercise) {
    feedback = null;
    revealed = false;
    choice = "";
    input = "";
    selected = [];
    hinted = false;
    help = false;
    options = shuffled(exercise.options ?? []);
    pool = stepPool(exercise);
  }

  function stepPool(exercise: Exercise) {
    const steps = shuffled(exercise.steps ?? []);
    return steps.length > 1 && checkProof(exercise, steps).correct
      ? [...steps.slice(1), steps[0]]
      : steps;
  }
  let proof = $derived(checkProof(current, selected));

  $effect(() => {
    const exercise = current;
    if (exercise) untrack(() => prepare(exercise));
  });

  const normalize = (value: string) =>
    value.normalize("NFC").trim().replace(/\s+/g, " ");
  let targetWords = $derived(current?.answer.split(/\s+/) ?? []);
  let typedWords = $derived(input.trim() ? input.trim().split(/\s+/) : []);
  let matchingWords = $derived(
    typedWords.filter((word, i) => word === targetWords[i]).length,
  );
  let symbols = $derived([
    ...new Set(
      (current?.answer.match(/\P{M}\p{M}*/gu) ?? []).filter((symbol) =>
        /[^\p{Script=Cyrillic}a-zA-Z0-9\s.,:;!?\(\)\[\]{}"«»\-–—]/u.test(
          symbol,
        ),
      ),
    ),
  ]);
  let canCheck = $derived(
    current?.mode === "copy"
      ? !!input.trim()
      : current?.mode === "proof"
        ? selected.length === current.steps?.length
        : !!choice,
  );

  function grade(correct: boolean) {
    if (!current || feedback !== null) return;
    feedback = correct;
    if (correct) solved++;
    onResult(current, correct);
  }
  function check() {
    if (!current || !canCheck || feedback !== null) return;
    if (current.mode === "copy")
      grade(normalize(input) === normalize(current.answer));
    else if (current.mode === "proof") grade(proof.correct);
    else grade(choice === current.answer);
  }
  function next() {
    if (feedback === null) return;
    if (index + 1 >= queue.length) finished = true;
    else {
      index++;
      window.scrollTo(0, 0);
    }
  }
  function addStep(step: string) {
    if (feedback !== null) return;
    selected = [...selected, step];
    pool = pool.filter((value) => value !== step);
  }
  function removeStep(step: string) {
    if (feedback !== null) return;
    selected = selected.filter((value) => value !== step);
    pool = [...pool, step];
  }
  async function insertSymbol(symbol: string) {
    if (!copyArea || feedback !== null) return;
    const start = copyArea.selectionStart,
      end = copyArea.selectionEnd;
    input = input.slice(0, start) + symbol + input.slice(end);
    await tick();
    copyArea?.focus();
    copyArea?.setSelectionRange(start + symbol.length, start + symbol.length);
  }

  function keydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (
      target?.tagName === "TEXTAREA" ||
      target?.tagName === "INPUT" ||
      target?.tagName === "BUTTON"
    )
      return;
    if (event.key === "Enter" && feedback !== null && !finished) next();
    else if (event.key === "Enter" && current?.mode === "cards" && !revealed)
      revealed = true;
  }
</script>

<svelte:window onkeydown={keydown} />

<div class="game-wrap">
  <button class="text-button back-link" onclick={onClose}>
    <ArrowLeft size={17} /> К режимам подготовки
  </button>
  {#if finished}
    <section class="game-card finished-card">
      <div class="finish-icon"><Sparkles size={32} /></div>
      <p class="eyebrow">Тренировка завершена</p>
      <h1>Разбор завершён</h1>
      <p class="muted">
        Вы прошли {queue.length} заданий. Сверьте результат и вернитесь к сложным
        местам.
      </p>
      <div class="finish-score">
        <strong>{solved}</strong><span> / {queue.length}</span>
      </div>
      <p class="muted">Верных ответов</p>
      <div class="finish-actions">
        <button class="primary-button" onclick={onRestart}>
          <RotateCcw size={17} /> Повторить тренировку
        </button><button class="secondary-button" onclick={onClose}>
          К тренировкам <ArrowRight size={17} />
        </button>
      </div>
    </section>
  {:else if current && ticket && mode}
    <div class="game-meta">
      <span class="tag {mode.color}">
        {current.hint
          ? "У доски"
          : current.id.startsWith("oral")
            ? "А если…"
            : mode.title}
      </span><span class="muted">
        Задание {index + 1} из {queue.length}
      </span>
    </div>
    <div class="progress-track game-progress">
      <span style:width={`${percent}%`}></span>
    </div>
    <section class="game-card">
      <div class="game-ticket">
        Билет {ticket.id}
        <ChevronRight size={14} />
        {ticket.shortTitle}
      </div>
      <h1 class="game-question">{@html renderInline(current.prompt)}</h1>

      {#if current.mode === "cards"}
        {#if revealed}
          <div class="answer-reveal">
            <span class="eyebrow">Ответ</span>
            <p>{@html renderInline(current.answer)}</p>
          </div>
          {#if feedback === null}<p class="muted">
              Получилось ответить самостоятельно?
            </p>
            <div class="game-actions">
              <button class="secondary-button" onclick={() => grade(false)}>
                <X size={18} /> Нужно повторить
              </button><button
                class="primary-button"
                onclick={() => grade(true)}
              >
                <Check size={18} /> Вспомнил
              </button>
            </div>{/if}
        {:else}
          <div class="hidden-card">
            <Eye size={26} />
            <p>Сначала ответьте своими словами.</p>
          </div>
          {#if current.hint}{#if hinted}<p>{current.hint}</p>{:else}<button
                class="text-button"
                onclick={() => (hinted = true)}
              >
                Подсказка
              </button>{/if}{/if}
          <button class="primary-button" onclick={() => (revealed = true)}>
            <Eye size={18} /> Показать ответ
          </button>
        {/if}
      {:else if current.mode === "proof"}
        <p class="muted">
          Соберите рассуждение. Независимые шаги можно менять местами. Нажмите
          на выбранный шаг, чтобы вернуть его обратно.
        </p>
        <div class="proof-selected">
          {#if selected.length === 0}<div class="proof-placeholder">
              Здесь появятся шаги доказательства
            </div>{/if}
          {#each selected as step, i (step)}
            <button
              class={[
                "proof-step",
                "chosen",
                {
                  wrong: feedback === false && !proof.valid[i],
                  right: feedback !== null && proof.valid[i],
                },
              ]}
              disabled={feedback !== null}
              onclick={() => removeStep(step)}
            >
              <span class="step-number">{i + 1}</span><span>{step}</span><X
                size={15}
              />
            </button>
          {/each}
        </div>
        <div class="proof-pool">
          {#each pool as step (step)}<button
              class="proof-step"
              disabled={feedback !== null}
              onclick={() => addStep(step)}
            >
              <span class="step-number">+</span><span>{step}</span><ArrowRight
                size={16}
              />
            </button>{/each}
        </div>
        {#if feedback === false}<div class="answer-reveal">
            <span class="eyebrow">Один из допустимых порядков</span>
            <ol>
              {#each current.steps ?? [] as step}<li>{step}</li>{/each}
            </ol>
          </div>{/if}
      {:else if current.mode === "copy"}
        <div class="copy-target">
          <span class="eyebrow">Образец</span>
          <p>{current.answer}</p>
        </div>
        <label class="field-label" for="copy-input">Ваш текст</label>
        {#if symbols.length && feedback === null}<div
            class="symbol-toolbar"
            aria-label="Вставить математический символ"
          >
            {#each symbols as symbol}<button
                type="button"
                title={`Вставить ${symbol}`}
                onclick={() => insertSymbol(symbol)}
              >
                {symbol}
              </button>{/each}
          </div>{/if}
        <textarea
          id="copy-input"
          class="copy-input"
          rows={current.answer.length > 180 ? 8 : 4}
          bind:value={input}
          bind:this={copyArea}
          placeholder="Начните переписывать…"
          disabled={feedback !== null}
          spellcheck="false"></textarea>
        <div class="copy-meta">
          <span>
            {matchingWords} / {targetWords.length} слов совпадает на своих местах
          </span><span>{input.length} символов</span>
        </div>
        {#if feedback === false}<div class="answer-reveal">
            <span class="eyebrow">Сравните с образцом</span>
            <p class="word-diff">
              {#each targetWords as word, i}<span
                  class={{ "word-error": word !== typedWords[i] }}
                >
                  {word}{" "}
                </span>{/each}
            </p>
          </div>{/if}
      {:else}
        <div class="answer-options">
          {#each options as option, i}
            <button
              class={[
                "answer-option",
                {
                  selected: choice === option,
                  right: feedback !== null && option === current.answer,
                  wrong: feedback === false && choice === option,
                },
              ]}
              disabled={feedback !== null}
              onclick={() => (choice = option)}
            >
              <span class="option-letter">{["А", "Б", "В", "Г"][i]}</span><span>
                {@html renderInline(option)}
              </span>{#if feedback !== null && option === current.answer}<Check
                  size={19}
                />{:else if feedback === false && choice === option}<X
                  size={19}
                />{/if}
            </button>
          {/each}
        </div>
      {/if}

      {#if current.mode !== "cards" && feedback === null}
        <div class="game-actions">
          <button
            class="text-button"
            onclick={() => {
              selected = [];
              pool = stepPool(current);
              choice = "";
              input = "";
            }}
          >
            <Undo2 size={16} /> Сбросить ответ
          </button><button
            class="primary-button"
            disabled={!canCheck}
            onclick={check}
          >
            {mode.action}
            <Check size={17} />
          </button>
        </div>
      {/if}
      {#if feedback !== null}
        <div class={["feedback", { success: feedback }]}>
          {#if feedback}<CircleCheck size={20} />{:else}<X size={20} />{/if}
          <div>
            <strong>{feedback ? "Верно!" : "Нужно повторить"}</strong>
            <p>
              {feedback
                ? "Результат сохранён."
                : current.mode === "proof"
                  ? "Красным отмечены шаги, для которых ещё не было нужных условий."
                  : "Изучите правильный ответ и попробуйте ещё раз в следующей тренировке."}
            </p>
          </div>
        </div>
        <div class="game-actions">
          <button class="text-button" onclick={() => (help = !help)}>
            {help ? "Скрыть конспект" : "Посмотреть конспект"}
          </button><button class="primary-button" onclick={next}>
            {index + 1 === queue.length ? "Завершить" : "Следующее задание"}
            <ArrowRight size={18} />
          </button>
        </div>
        {#if help}<div class="study-content mini-notes">
            {@html ticket.html}
          </div>{/if}
      {/if}
    </section>
  {:else}
    <section class="game-card">
      <h2>Нет заданий</h2>
      <p>Выберите другой билет или режим.</p>
      <button class="primary-button" onclick={onClose}>Назад</button>
    </section>
  {/if}
</div>
