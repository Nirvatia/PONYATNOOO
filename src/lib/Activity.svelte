<script lang="ts">
  import { localDay, volume, type Progress } from "./progress";
  import { topics } from "./tickets";
  import { ArrowRight, RotateCcw, AlertCircle } from "lucide-svelte";

  type Item = {
    id: number;
    shortTitle: string;
    state: string;
    topic: number;
    errors: number;
    solved: number;
    total: number;
  };
  let {
    progress,
    stats,
    today,
    read,
    retry,
    recall,
  }: {
    progress: Progress;
    stats: Item[];
    today: string;
    read: (id: number) => void;
    retry: (id: number) => void;
    recall: (id: number) => void;
  } = $props();

  const colors = [
    "Новый",
    "В работе",
    "Ответил сам",
    "Подтверждён",
    "Повторить",
    "Есть ошибки",
  ];
  function level(t: Item) {
    if (t.state === "Повторить" || t.state === "Сверить заново") return 4;
    if (t.errors) return 5;
    return colors.indexOf(t.state);
  }
  let weak = $derived(
    stats
      .filter((t) => level(t) >= 4)
      .sort((a, b) => b.errors - a.errors || a.id - b.id),
  );
  let chosen = $state(0);
  let current = $derived(
    stats[chosen - 1] ?? weak[0] ?? stats[progress.lastTicket - 1] ?? stats[0],
  );
  let metric = $state("all"),
    offset = $state(13);
  function history(end: string) {
    const stamp = new Date(end + "T12:00:00");
    return Array.from({ length: 14 }, (_, i) => {
      const date = new Date(stamp);
      date.setDate(stamp.getDate() - 13 + i);
      const key = localDay(date);
      const data = progress.activity[key];
      const count = data ? volume(data) : 0;
      const label = date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
      });
      return {
        date,
        key,
        label,
        data,
        count,
        legacy: !data && progress.days.includes(key),
      };
    });
  }
  let days = $derived(history(today));
  let day = $derived(days[offset]);
  let max = $derived(Math.max(1, ...days.map((d) => d.count)));
</script>

<div class="charts">
  <section class="map">
    <h2>Карта знаний</h2>
    <p>Выберите номер, чтобы увидеть результат по билету.</p>
    {#each topics as topic, i}
      <div class="line">
        <span>{topic.title}</span>
        <div class="cells">
          {#each stats.filter((t) => t.topic === i) as item}
            <button
              data-level={level(item)}
              aria-pressed={current === item}
              title={item.shortTitle + " · " + colors[level(item)]}
              aria-label={"Билет " +
                item.id +
                " · " +
                item.shortTitle +
                " · " +
                colors[level(item)]}
              onclick={() => (chosen = item.id)}
            >
              {item.id}
            </button>
          {/each}
        </div>
      </div>
    {/each}
    <div class="legend">
      {#each colors as name, i}<span data-level={i}><i></i>{name}</span>{/each}
    </div>
    <div class="selected" aria-live="polite">
      <strong>{current.id}. {current.shortTitle}</strong>
      <p>
        {current.state} · Решено {current.solved} из {current.total} · Ошибок {current.errors}
      </p>
      <div class="links">
        <button onclick={() => read(current.id)}>
          Открыть <ArrowRight size={15} />
        </button>
        {#if current.errors}<button onclick={() => retry(current.id)}>
            Исправить ошибки
          </button>{:else}<button onclick={() => recall(current.id)}>
            Ответить по памяти
          </button>{/if}
      </div>
    </div>
  </section>
  <section>
    <h2>Динамика за 14 дней</h2>
    <div class="links">
      <button aria-pressed={metric === "all"} onclick={() => (metric = "all")}>
        Все задания
      </button>
      <button
        aria-pressed={metric === "score"}
        onclick={() => (metric = "score")}
      >
        Точность
      </button>
    </div>
    <div class="bars">
      {#each days as d, i}
        <button
          aria-pressed={offset === i}
          onclick={() => (offset = i)}
          aria-label={d.label}
          title={d.label}
        >
          <span class="amount">
            {metric === "all"
              ? d.count || ""
              : d.data?.exercises
                ? Math.round((100 * d.data.correct) / d.data.exercises) + "%"
                : ""}
          </span>
          <div class="bar">
            {#if metric === "all" && d.count}<i
                style:height={(100 * d.count) / max + "%"}
              ></i>
            {:else if metric === "score" && d.data?.exercises}
              <i class="poor" style:height="100%"></i>
              <i style:height={(100 * d.data.correct) / d.data.exercises + "%"}
              ></i>
            {:else if d.legacy}<b>•</b>{/if}
          </div>
          <small>{d.date.getDate()}</small>
        </button>
      {/each}
    </div>
    <div class="details" aria-live="polite">
      <strong>
        {day.label} · {day.key === today ? "сегодня" : "итог дня"}
      </strong>
      {#if day.data}
        <p>
          Всего заданий — {day.count}. Верных ответов в практике — {day.data
            .correct} из {day.data.exercises}{day.data.exercises
            ? " (" +
              Math.round((day.data.correct * 100) / day.data.exercises) +
              "%)"
            : ""}.
        </p>
        <p>
          Уроков — {day.data.lessons}, билетов прочитано — {day.data.reading},
          устных ответов — {day.data.reviews}, фрагментов — {day.data.writing}.
        </p>
      {:else}
        <p>
          {day.legacy
            ? "В этот день вы занимались до появления дневной статистики. Точное число заданий неизвестно."
            : "В этот день пока нет выполненных заданий."}
        </p>
      {/if}
    </div>
    {#if days.some((d) => d.legacy)}<p>
        Точкой отмечены дни занятий без точных счётчиков.
      </p>{/if}
    <p>
      {metric === "score"
        ? "Зелёный показывает долю верных ответов в практике, красный — ошибок."
        : "В цель входят ответы в практике, устные ответы, новые уроки, прочитанные билеты и завершённые фрагменты."}
    </p>
  </section>
</div>
<section class="weak">
  <h2>Над чем поработать</h2>
  {#each weak as t}
    <button onclick={() => (t.errors ? retry(t.id) : recall(t.id))}>
      {#if t.errors}<AlertCircle size={18} />{:else}<RotateCcw size={18} />{/if}
      <b>{t.id}. {t.shortTitle}</b><span>
        {t.errors ? "Ошибок — " + t.errors : t.state}
      </span><ArrowRight size={16} />
    </button>
  {:else}
    <p>
      Нет ошибок и назначенных повторений. После практики здесь появятся темы
      для разбора.
    </p>
  {/each}
</section>

<style>
  .charts {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 1.2rem;
    margin: 1.25rem 0;
  }
  section {
    min-width: 0;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 16px;
    padding: clamp(1rem, 2vw, 1.7rem);
  }
  h2 {
    font-size: 1.6rem;
  }
  p,
  .line,
  .legend,
  .links,
  .weak span {
    color: var(--muted);
    font-size: 0.87rem;
  }
  .line {
    display: grid;
    grid-template-columns: 32% auto;
    align-items: center;
    gap: 1rem;
    margin-top: 0.7rem;
    line-height: 1.35;
  }
  .cells {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 5px;
  }
  [data-level] {
    --tone: var(--muted);
  }
  [data-level="1"] {
    --tone: var(--accent);
  }
  [data-level="2"] {
    --tone: light-dark(#2672aa, #91c8ff);
  }
  [data-level="3"] {
    --tone: var(--green);
  }
  [data-level="4"] {
    --tone: var(--hot);
  }
  [data-level="5"] {
    --tone: var(--red);
  }
  .cells button {
    text-align: center;
    aspect-ratio: 1;
    color: var(--tone);
    font-weight: 750;
    border-radius: 8px;
    background: color-mix(in srgb, var(--tone) 14%, var(--surface));
  }
  .cells button[aria-pressed="true"],
  .cells button:hover {
    outline: 1.5px solid var(--tone);
    outline-offset: 1px;
  }
  .legend,
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem 1rem;
    margin-top: 1.2rem;
  }
  .legend {
    font-size: 0.78rem;
  }
  .legend i {
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 0.35rem;
    border-radius: 50%;
    background: var(--tone);
  }
  .selected,
  .details {
    margin-top: 1.2rem;
    background: var(--bg);
    border-radius: 12px;
    padding: 1rem;
  }
  .selected p,
  .details p {
    margin: 0.3rem 0;
  }
  strong {
    color: var(--ink);
  }
  .links {
    margin-top: 0.7rem;
  }
  .links button[aria-pressed="false"] {
    color: var(--muted);
  }
  .links button[aria-pressed="true"] {
    border-bottom: 1px solid var(--accent);
  }
  .bars {
    display: grid;
    grid-template-columns: repeat(14, minmax(0, 1fr));
    gap: 4px;
    margin-top: 1.6rem;
  }
  .bars button {
    text-align: center;
  }
  .amount {
    display: block;
    height: 1.35rem;
    font-size: 0.7rem;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }
  @media (max-width: 580px) {
    .amount {
      display: none;
    }
  }
  .bar {
    height: 140px;
    border-radius: 5px;
    background: var(--soft);
    position: relative;
    overflow: hidden;
  }
  .bar i {
    position: absolute;
    inset: auto 0 0;
    background: var(--green);
    border-radius: 4px;
  }
  .bar i.poor {
    background: var(--red);
  }
  .bar b {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
  }
  .bars small {
    font-size: 0.75rem;
  }
  .bars button[aria-pressed="true"] .bar {
    outline: 1px solid var(--accent);
    outline-offset: 1px;
  }
  .bars button[aria-pressed="true"] small {
    color: var(--accent);
  }
  .weak {
    margin-bottom: 1.25rem;
  }
  .weak button {
    margin-top: 0.8rem;
    border-top: 1px solid var(--rule);
    display: flex;
    gap: 0.8rem;
    align-items: center;
    width: 100%;
    padding-top: 0.8rem;
  }
  .weak b {
    color: var(--text);
    font-weight: 620;
  }
  .weak span {
    margin-left: auto;
    white-space: nowrap;
  }
  @media (max-width: 970px) {
    .charts {
      grid-template-columns: 1fr;
    }
    .cells {
      max-width: 390px;
    }
  }
  @media (max-width: 600px) {
    .line {
      display: block;
    }
    .cells {
      margin-top: 0.4rem;
      gap: 4px;
    }
    .weak button {
      display: grid;
      grid-template-columns: auto 1fr auto;
    }
    .weak span {
      grid-row: 2;
      grid-column: 2;
      margin: 0;
    }
    .bar {
      height: 100px;
    }
  }
</style>
