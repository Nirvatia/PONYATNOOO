<script lang="ts">
  import { tick } from "svelte";
  import {
    ArrowLeft,
    ArrowRight,
    BookOpen,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    Code2,
    FilePenLine,
    Keyboard,
    Sigma,
    X,
  } from "lucide-svelte";
  import { tickets } from "./tickets";
  import { canonicalMath, renderMath } from "./markdown";
  import {
    compareRewrite,
    keyPreview,
    mathKeys,
    matchesRewrite,
    previewSegments,
    rewriteParts,
    type MathKey,
  } from "./rewrite";
  import type { RewriteRecord } from "./progress";

  let {
    ticketId,
    record,
    onTicket,
    onUpdate,
    onComplete,
    onClose,
  }: {
    ticketId: number;
    record: RewriteRecord;
    onTicket: (id: number) => void;
    onUpdate: (record: RewriteRecord) => void;
    onComplete: () => void;
    onClose: () => void;
  } = $props();

  let ticket = $derived(tickets.find((item) => item.id === ticketId)!);
  let parts = $derived(rewriteParts[ticketId] ?? []);
  let completed = $derived(
    new Set(
      parts
        .filter((part) => record.completed.includes(part.id))
        .map((part) => part.id),
    ),
  );
  let archived = $derived(
    Object.entries(record.drafts).filter(
      ([id, text]) => text.trim() && !parts.some((part) => part.id === id),
    ),
  );
  let current = $derived(
    parts.find((part) => part.id === record.active) ??
      parts.find((part) => !completed.has(part.id)) ??
      parts[0],
  );
  let index = $derived(parts.indexOf(current));
  let draft = $derived(record.drafts[current?.id] ?? "");
  let checkedId = $state("");
  let sourceVisible = $state(false);
  let editor = $state<HTMLTextAreaElement>();
  let formulaEditor = $state<HTMLTextAreaElement>();
  let formulaOpen = $state(false);
  let formula = $state("");
  let rangeStart = $state(0);
  let rangeEnd = $state(0);
  let feedback = $derived(
    checkedId === current?.id ? compareRewrite(current.expected, draft) : null,
  );
  let percentage = $derived(
    parts.length ? Math.round((completed.size / parts.length) * 100) : 0,
  );
  let palette = $derived(
    mathKeys(current?.formulas ?? []).map((key) => ({
      key,
      html: keyPreview(key),
    })),
  );
  let formulaHtml = $derived(formula.trim() ? renderMath(formula, true) : "");
  let formulaValid = $derived(
    !!formula.trim() && canonicalMath(formula) !== null,
  );
  let textSymbols = $derived([
    ...new Set(
      current?.segments
        .filter((segment) => segment.type === "text")
        .map((segment) => segment.value)
        .join("")
        .match(/[«»—–α-ωΑ-Ω∀∃→↔≡¬∨∧±×·↑↓≤≥≠∈∉∅∞₀₁₂₃₄₅₆₇₈₉|*#=<>]/gu) ?? [],
    ),
  ]);

  function choosePart(id: string) {
    checkedId = "";
    sourceVisible = false;
    formulaOpen = false;
    onUpdate({ ...record, active: id });
  }

  function changeDraft(value: string) {
    if (!current) return;
    const saved = new Set(record.completed);
    if (saved.has(current.id) && !matchesRewrite(current.expected, value))
      saved.delete(current.id);
    onUpdate({
      ...record,
      active: current.id,
      completed: [...saved],
      drafts: { ...record.drafts, [current.id]: value },
    });
  }

  function check() {
    if (!current || !draft.trim()) return;
    checkedId = current.id;
    if (!matchesRewrite(current.expected, draft)) return;
    const alreadyCompleted = record.completed.includes(current.id);
    onUpdate({
      ...record,
      active: current.id,
      completed: [...new Set([...record.completed, current.id])],
      drafts: { ...record.drafts, [current.id]: draft },
    });
    if (!alreadyCompleted) onComplete();
  }

  function next() {
    const pending =
      parts.slice(index + 1).find((part) => !completed.has(part.id)) ??
      parts.find((part) => !completed.has(part.id));
    if (pending) choosePart(pending.id);
    else if (index + 1 < parts.length) choosePart(parts[index + 1].id);
  }

  async function insertText(
    value: string,
    start = editor?.selectionStart ?? draft.length,
    end = editor?.selectionEnd ?? start,
  ) {
    changeDraft(draft.slice(0, start) + value + draft.slice(end));
    await tick();
    editor?.focus();
    editor?.setSelectionRange(start + value.length, start + value.length);
  }

  async function openFormula() {
    rangeStart = editor?.selectionStart ?? draft.length;
    rangeEnd = editor?.selectionEnd ?? rangeStart;
    formula = "";
    for (const match of draft.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g)) {
      const start = match.index,
        end = start + match[0].length;
      if (rangeStart >= start && rangeEnd <= end && rangeStart < end) {
        formula = match[1] ?? match[2];
        rangeStart = start;
        rangeEnd = end;
        break;
      }
    }
    formulaOpen = true;
    await tick();
    formulaEditor?.focus();
  }

  async function insertMathKey(key: MathKey) {
    const start = formulaEditor?.selectionStart ?? formula.length,
      end = formulaEditor?.selectionEnd ?? start;
    formula = formula.slice(0, start) + key.insert + formula.slice(end);
    await tick();
    formulaEditor?.focus();
    const position = start + (key.caret ?? key.insert.length);
    formulaEditor?.setSelectionRange(position, position);
  }

  async function insertFormula() {
    if (!formulaValid) return;
    formulaOpen = false;
    await insertText(
      `$${formula.trim().replace(/\r?\n/g, " ")}$`,
      rangeStart,
      rangeEnd,
    );
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (formulaOpen && event.key === "Escape") formulaOpen = false;
  }}
/>

<div class="rewrite-layout">
  <div class="page-heading rewrite-heading">
    <div>
      <p class="eyebrow">Переписывание</p>
      <h1>Полный ответ на билет</h1>
      <p>
        Здесь проверяется совпадение с образцом. Для ответа своими словами
        используйте «Чистый лист».
      </p>
    </div>
    <button class="text-button" onclick={onClose}>
      <ArrowLeft size={17} /> К билетам
    </button>
  </div>

  <div class="rewrite-ticket-select panel">
    <label for="rewrite-ticket">
      Билет<select
        id="rewrite-ticket"
        value={ticketId}
        onchange={(event) => {
          checkedId = "";
          sourceVisible = false;
          formulaOpen = false;
          onTicket(Number(event.currentTarget.value));
        }}
      >
        {#each tickets as item}<option value={item.id}>
            №{item.id} · {item.shortTitle}
          </option>{/each}
      </select>
    </label>
    <div class="rewrite-total">
      <div>
        <strong>{completed.size} / {parts.length} частей</strong><span>
          {percentage}%
        </span>
      </div>
      <div class="progress-track">
        <span style:width={`${percentage}%`}></span>
      </div>
    </div>
  </div>

  {#if archived.length}
    <details>
      <summary>Черновики из предыдущей редакции ({archived.length})</summary>
      <p>Эти фрагменты изменились. Старый текст доступен для сверки.</p>
      {#each archived as [key, value]}<h3>Часть {key.split("-")[0]}</h3>
        <p class="draft">{value}</p>{/each}
    </details>
  {/if}
  {#if current}
    <div class="rewrite-workspace">
      <section class="game-card rewrite-editor-card">
        <div class="game-meta">
          <span class="tag violet">
            Часть {index + 1} из {parts.length}
          </span><span class="muted">{current.label}</span>
        </div>
        <h2>{ticket.shortTitle}</h2>
        {#if completed.size === parts.length}<div class="feedback success">
            <CircleCheck size={21} />
            <div>
              <strong>Полный ответ переписан!</strong>
              <p>Можно повторить любую часть или выбрать следующий билет.</p>
            </div>
          </div>{/if}
        <div class="rewrite-sample">
          <div class="rewrite-sample-header">
            <span class="eyebrow">
              Образец
            </span>{#if current.formulas.length}<button
                class="text-button"
                onclick={() => (sourceVisible = !sourceVisible)}
              >
                <Code2 size={16} />
                {sourceVisible ? "Скрыть запись" : "Запись формул"}
              </button>{/if}
          </div>
          <div class="rewrite-sample-text">
            {#each current.segments as segment}{#if segment.type === "math"}<span
                  class="rewrite-formula"
                >
                  {@html renderMath(segment.value)}
                </span>{:else}{segment.value}{/if}{/each}
          </div>
          {#if sourceVisible}<div class="rewrite-source">
              <p class="muted">
                Формулы записываются между знаками $. Используйте редактор Σ,
                чтобы не вводить эту разметку вручную.
              </p>
              <code>{current.expected}</code>
            </div>{/if}
        </div>
        <div class="rewrite-editor-label">
          <label class="field-label" for="rewrite-input">Ваш ответ</label><span
            class="muted"
          >
            Черновик сохраняется автоматически
          </span>
        </div>
        <div class="rewrite-toolbar">
          <button class="secondary-button math-open" onclick={openFormula}>
            <Sigma size={19} /> Вставить / изменить формулу
          </button>{#each textSymbols as symbol}<button
              class="rewrite-text-key"
              title={`Вставить ${symbol}`}
              onclick={() => insertText(symbol)}
            >
              {symbol}
            </button>{/each}
        </div>
        <textarea
          id="rewrite-input"
          class="copy-input rewrite-input"
          placeholder="Перепишите эту часть ответа…"
          rows={Math.max(
            4,
            Math.min(9, Math.ceil(current.expected.length / 45)),
          )}
          maxlength={Math.max(1500, current.expected.length * 4)}
          value={draft}
          bind:this={editor}
          oninput={(event) => changeDraft(event.currentTarget.value)}
          spellcheck="false"
          aria-describedby="rewrite-editor-help"></textarea>
        <p id="rewrite-editor-help" class="muted rewrite-help">
          Нажмите Σ, чтобы создать формулу с помощью математических кнопок. Для
          редактирования уже записанной формулы поставьте курсор внутри неё.
        </p>
        {#if draft.trim()}<div class="rewrite-preview">
            <span class="eyebrow">Как выглядит ваш ответ</span>
            <div class="rewrite-sample-text">
              {#each previewSegments(draft) as segment}{#if segment.type === "math"}<span
                    class="rewrite-formula"
                  >
                    {@html renderMath(segment.value)}
                  </span>{:else}{segment.value}{/if}{/each}
            </div>
          </div>{/if}
        {#if feedback}
          <div class={["feedback", { success: feedback.correct }]}>
            {#if feedback.correct}<CircleCheck size={20} />{:else}<X
                size={20}
              />{/if}
            <div>
              <strong>
                {feedback.correct
                  ? completed.has(current.id)
                    ? "Часть освоена"
                    : "Текст совпадает"
                  : "Исправьте выделенные фрагменты"}
              </strong>
              <p>
                {feedback.correct
                  ? completed.has(current.id)
                    ? "Результат сохранён. Переходите к следующей части."
                    : "Нажмите «Проверить часть», чтобы сохранить результат."
                  : `Совпало ${feedback.matched} из ${feedback.total} элементов. Подсветка обновляется при исправлениях.`}
              </p>
            </div>
          </div>
          {#if !feedback.correct}<div class="rewrite-diff">
              <div>
                <span class="eyebrow">Что нужно добавить или исправить</span>
                <p>
                  {#each feedback.target as segment}<span
                      class={{ "diff-missing": segment.state === "missing" }}
                    >
                      {segment.text}
                    </span>{/each}
                </p>
              </div>
              <div>
                <span class="eyebrow">
                  Лишние или неверные части вашего ответа
                </span>
                <p>
                  {#each feedback.typed as segment}<span
                      class={{ "diff-extra": segment.state === "extra" }}
                    >
                      {segment.text}
                    </span>{/each}
                </p>
              </div>
            </div>{/if}
        {/if}
        <div class="game-actions">
          <button
            class="secondary-button"
            disabled={index === 0}
            onclick={() => choosePart(parts[index - 1].id)}
          >
            <ChevronLeft size={16} /> Назад
          </button><button
            class="primary-button"
            disabled={!draft.trim()}
            onclick={check}
          >
            <Check size={17} /> Проверить часть
          </button>{#if completed.has(current.id)}<button
              class="secondary-button"
              disabled={completed.size === parts.length &&
                index === parts.length - 1}
              onclick={next}
            >
              Следующая часть <ArrowRight size={17} />
            </button>{/if}
        </div>
      </section>
      <aside class="panel rewrite-parts-panel">
        <div class="rewrite-parts-header">
          <h3>Части ответа</h3>
          <span>{completed.size}/{parts.length}</span>
        </div>
        <p class="muted">Вы можете вернуться к любому фрагменту.</p>
        <div class="rewrite-parts-list">
          {#each parts as part, i}<button
              class={[
                "rewrite-part-button",
                {
                  active: part.id === current.id,
                  done: completed.has(part.id),
                },
              ]}
              onclick={() => choosePart(part.id)}
            >
              <span class="part-icon">
                {#if completed.has(part.id)}<Check size={15} />{:else}{i +
                    1}{/if}
              </span><span>
                {part.label}{#if record.drafts[part.id] && !completed.has(part.id)}<small>
                    Черновик
                  </small>{/if}
              </span>{#if part.id === current.id}<ChevronRight size={15} />{/if}
            </button>{/each}
        </div>
      </aside>
    </div>
  {/if}
</div>

{#if formulaOpen}<div class="modal-backdrop" role="presentation">
    <div
      class="modal formula-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Редактор формул"
    >
      <div class="formula-modal-title">
        <span class="mode-icon violet"><Sigma size={24} /></span>
        <div>
          <h2>Редактор формул</h2>
          <p class="muted">
            Наберите формулу обычными клавишами или выберите обозначения.
          </p>
        </div>
        <button
          class="icon-button"
          aria-label="Закрыть редактор формул"
          onclick={() => (formulaOpen = false)}
        >
          <X size={20} />
        </button>
      </div>
      <label class="field-label" for="formula-input">
        Математическая запись
      </label><textarea
        id="formula-input"
        class="copy-input formula-input"
        rows="3"
        bind:value={formula}
        bind:this={formulaEditor}
        placeholder="Например: \Phi=\sigma"
        spellcheck="false"></textarea>
      <div class="formula-keys">
        <span class="field-label">
          <Keyboard size={16} /> Символы и шаблоны для этой части
        </span>
        <div>
          {#each palette as item}<button
              class="formula-key"
              title={item.key.label}
              aria-label={`Вставить ${item.key.label}`}
              onclick={() => insertMathKey(item.key)}
            >
              {#if item.html}{@html item.html}{:else}{item.key.label}{/if}
            </button>{/each}
        </div>
      </div>
      <div class="formula-render">
        <span class="eyebrow">
          Предпросмотр
        </span>{#if formulaHtml}{@html formulaHtml}{:else}<p class="muted">
            Формула появится здесь
          </p>{/if}
      </div>
      {#if formula.trim() && !formulaValid}<p class="muted">
          Проверьте скобки и команды в формуле.
        </p>{/if}
      <div class="game-actions">
        <button class="secondary-button" onclick={() => (formulaOpen = false)}>
          Отмена
        </button><button
          class="primary-button"
          disabled={!formulaValid}
          onclick={insertFormula}
        >
          <Check size={17} /> Вставить формулу
        </button>
      </div>
    </div>
  </div>{/if}
