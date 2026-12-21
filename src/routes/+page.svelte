<script lang="ts">
  import { onMount } from "svelte";
  import {
    ArrowRight,
    ArrowUpRight,
    BarChart3,
    BookOpen,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    CircleHelp,
    ClipboardCheck,
    Flame,
    FilePenLine,
    GraduationCap,
    Layers,
    LayoutGrid,
    ListOrdered,
    Menu,
    PenLine,
    Play,
    RotateCcw,
    Search,
    Shuffle,
    Sigma,
    Sparkles,
    Target,
    X,
  } from "lucide-svelte";
  import { tickets, topics, difficultyNames, type Ticket } from "$lib/tickets";
  import {
    exercises,
    modes as studyModes,
    shuffled,
    type Exercise,
    type Mode,
  } from "$lib/exercises";
  import {
    emptyProgress,
    emptyRewrite,
    loadProgress,
    localDay,
    recordAttempt,
    streak,
    STORAGE_KEY,
    type Progress,
    type RewriteRecord,
  } from "$lib/progress";
  import Game from "$lib/Game.svelte";
  import FullRewrite from "$lib/FullRewrite.svelte";
  import { rewriteParts } from "$lib/rewrite";

  type Screen =
    | "home"
    | "tickets"
    | "training"
    | "progress"
    | "exam"
    | "ticket"
    | "game"
    | "rewrite";
  const nav = [
    { id: "home", title: "Обзор", icon: LayoutGrid },
    { id: "tickets", title: "Все билеты", icon: BookOpen },
    { id: "training", title: "Тренировки", icon: Layers },
    { id: "rewrite", title: "Полный ответ", icon: FilePenLine },
    { id: "exam", title: "Пробный экзамен", icon: ClipboardCheck },
    { id: "progress", title: "Мой прогресс", icon: BarChart3 },
  ] as const;
  const modeIcons = {
    cards: Layers,
    formula: Sigma,
    gaps: CircleHelp,
    proof: ListOrdered,
    copy: PenLine,
  };
  const modes = studyModes.map((mode) => ({
    ...mode,
    icon: modeIcons[mode.id],
  }));
  let screen = $state<Screen>("home");
  let progress = $state<Progress>(emptyProgress());
  let ready = $state(false);
  let activeTicket = $state(1);
  let search = $state("");
  let topicFilter = $state(-1);
  let statusFilter = $state("all");
  let practiceTicket = $state(0);
  let sessionSize = $state(10);
  let queue = $state<Exercise[]>([]);
  let sessionKey = $state(0);
  let currentMode = $state<Mode | "mixed">("mixed");
  let gameScope = $state(0);
  let gameLimit = $state(10);
  let examId = $state(0);
  let examAnswer = $state("");
  let examRevealed = $state(false);
  let examRated = $state<boolean | null>(null);
  let mobileMenu = $state(false);
  let resetDialog = $state(false);

  onMount(() => {
    try {
      progress = loadProgress(localStorage.getItem(STORAGE_KEY));
    } catch {
      progress = emptyProgress();
    }
    ready = true;
  });
  $effect(() => {
    if (ready) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
      } catch {
        /* Browser storage can be unavailable. */
      }
    }
  });

  let results = $derived(
    exercises.filter((e) => progress.answers[e.id]?.lastCorrect),
  );
  let topicStats = $derived(
    topics.map((topic, index) => {
      const items = exercises.filter(
        (exercise) => tickets[exercise.ticket - 1].topic === index,
      );
      return {
        ...topic,
        total: items.length,
        done: items.filter(
          (exercise) => progress.answers[exercise.id]?.lastCorrect,
        ).length,
      };
    }),
  );
  let modeStats = $derived(
    modes.map((mode) => {
      const items = exercises.filter((exercise) => exercise.mode === mode.id);
      return {
        ...mode,
        total: items.length,
        done: items.filter(
          (exercise) => progress.answers[exercise.id]?.lastCorrect,
        ).length,
      };
    }),
  );
  let solved = $derived(results.length);
  let attempts = $derived(
    Object.values(progress.answers).reduce(
      (sum, item) => sum + item.attempts,
      0,
    ),
  );
  let correctAttempts = $derived(
    Object.values(progress.answers).reduce(
      (sum, item) => sum + item.correct,
      0,
    ),
  );
  let accuracy = $derived(
    attempts ? Math.round((correctAttempts / attempts) * 100) : 0,
  );
  let totalPercent = $derived(Math.round((solved / exercises.length) * 100));
  let rewriteStats = $derived(
    tickets.map((ticket) => {
      const parts = rewriteParts[ticket.id];
      const saved = new Set(progress.rewrites[ticket.id]?.completed ?? []);
      return {
        id: ticket.id,
        total: parts.length,
        done: parts.filter((part) => saved.has(part.id)).length,
      };
    }),
  );
  let rewriteTotal = $derived(
    rewriteStats.reduce((sum, item) => sum + item.total, 0),
  );
  let rewriteDone = $derived(
    rewriteStats.reduce((sum, item) => sum + item.done, 0),
  );
  let rewrittenTickets = $derived(
    rewriteStats.filter((item) => item.total > 0 && item.done === item.total)
      .length,
  );
  let ticketCounts = $derived(
    Object.fromEntries(
      tickets.map((t) => [
        t.id,
        {
          solved: results.filter((e) => e.ticket === t.id).length,
          total: exercises.filter((e) => e.ticket === t.id).length,
          attempted: exercises.filter(
            (e) => e.ticket === t.id && progress.answers[e.id],
          ).length,
        },
      ]),
    ),
  );
  let mastered = $derived(
    tickets.filter(
      (t) => ticketCounts[t.id].solved === ticketCounts[t.id].total,
    ).length,
  );
  let inProgress = $derived(
    tickets.filter(
      (t) =>
        (ticketCounts[t.id].attempted > 0 || progress.read.includes(t.id)) &&
        ticketCounts[t.id].solved < ticketCounts[t.id].total,
    ).length,
  );
  let recommended = $derived(
    [...tickets].sort((a, b) => {
      const aCount = ticketCounts[a.id],
        bCount = ticketCounts[b.id];
      const aComplete = aCount.solved === aCount.total,
        bComplete = bCount.solved === bCount.total;
      if (aComplete !== bComplete) return Number(aComplete) - Number(bComplete);
      if (!!aCount.attempted !== !!bCount.attempted)
        return Number(!!bCount.attempted) - Number(!!aCount.attempted);
      return a.id - b.id;
    })[0],
  );
  let selectedTicket = $derived(
    tickets.find((t) => t.id === activeTicket) ?? tickets[0],
  );
  let examTicket = $derived(tickets.find((t) => t.id === examId));
  let filtered = $derived(
    tickets.filter((t) => {
      const matchSearch = `${t.id} ${t.title} ${t.shortTitle}`
        .toLocaleLowerCase("ru")
        .includes(search.trim().toLocaleLowerCase("ru"));
      const count = ticketCounts[t.id];
      const started = count.attempted > 0 || progress.read.includes(t.id);
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "new" && !started) ||
        (statusFilter === "active" && started && count.solved < count.total) ||
        (statusFilter === "mastered" && count.solved === count.total);
      return (
        matchSearch &&
        (topicFilter === -1 || t.topic === topicFilter) &&
        matchStatus
      );
    }),
  );

  function navigate(next: Screen) {
    screen = next;
    mobileMenu = false;
    if (typeof window !== "undefined")
      window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openTicket(id: number) {
    activeTicket = id;
    navigate("ticket");
  }
  function openRewrite(id = progress.rewriteTicket) {
    progress.rewriteTicket = id;
    navigate("rewrite");
  }
  function updateRewrite(record: RewriteRecord) {
    progress.rewrites = {
      ...progress.rewrites,
      [progress.rewriteTicket]: record,
    };
  }
  function markRead(id: number) {
    if (!progress.read.includes(id)) progress.read = [...progress.read, id];
  }
  function addDay() {
    const day = localDay();
    if (!progress.days.includes(day)) progress.days = [...progress.days, day];
  }
  function result(exercise: Exercise, correct: boolean) {
    progress.answers = {
      ...progress.answers,
      [exercise.id]: recordAttempt(progress.answers[exercise.id], correct),
    };
    addDay();
  }
  function start(
    mode: Mode | "mixed",
    scope = practiceTicket,
    limit = screen === "training" ? sessionSize : scope ? 0 : sessionSize,
  ) {
    currentMode = mode;
    gameScope = scope;
    gameLimit = limit;
    const available = exercises.filter(
      (e) =>
        (mode === "mixed" || e.mode === mode) && (!scope || e.ticket === scope),
    );
    const pending = shuffled(
      available.filter((e) => !progress.answers[e.id]?.lastCorrect),
    );
    const masteredItems = shuffled(
      available.filter((e) => progress.answers[e.id]?.lastCorrect),
    );
    queue = [...pending, ...masteredItems].slice(
      0,
      limit === 0 ? undefined : limit,
    );
    sessionKey++;
    navigate("game");
  }
  function newExam(id = 0) {
    const eligible = tickets.filter((t) => t.id !== examId);
    examId = id || shuffled(eligible.length ? eligible : tickets)[0].id;
    examAnswer = "";
    examRevealed = false;
    examRated = null;
    navigate("exam");
  }
  function rateExam(correct: boolean) {
    if (!examId || examRated !== null || !examRevealed) return;
    examRated = correct;
    progress.exams = {
      ...progress.exams,
      [examId]: recordAttempt(progress.exams[examId], correct),
    };
    addDay();
  }
  function reset() {
    progress = emptyProgress();
    resetDialog = false;
  }
  function ticketPercent(id: number) {
    const count = ticketCounts[id];
    return count.total ? Math.round((count.solved / count.total) * 100) : 0;
  }
</script>

<svelte:head>
  <title>Логика · Подготовка к экзамену</title><meta
    name="description"
    content="21 билет по математической логике, интерактивные упражнения и прогресс подготовки."
  />
</svelte:head>

{#snippet ticketRow(t: Ticket)}
  <button class="ticket-row" onclick={() => openTicket(t.id)}>
    <span class={["ticket-number", { complete: ticketPercent(t.id) === 100 }]}>
      {#if ticketPercent(t.id) === 100}<Check size={19} />{:else}{String(
          t.id,
        ).padStart(2, "0")}{/if}
    </span>
    <span class="ticket-info">
      <strong>{t.shortTitle}</strong><span>{topics[t.topic].title}</span>
    </span>
    <span class="difficulty {t.difficulty}">
      <span class="tiny-dot"></span>{difficultyNames[t.difficulty]}
    </span>
    <span class="row-progress">
      <span class="progress-track">
        <span style:width={`${ticketPercent(t.id)}%`}></span>
      </span><span>{ticketCounts[t.id].solved}/{ticketCounts[t.id].total}</span>
    </span>
    <ChevronRight class="ticket-arrow" size={18} />
  </button>
{/snippet}

{#snippet modeCard(m: (typeof modes)[number], compact = false)}
  <button class={["mode-card", { compact }]} onclick={() => start(m.id)}>
    <span class="mode-icon {m.color}">
      <m.icon size={22} strokeWidth={1.8} />
    </span>
    <span class="mode-info">
      <strong>{m.title}</strong><span>{m.subtitle}</span>
    </span>
    <ArrowUpRight size={17} class="mode-arrow" />
  </button>
{/snippet}

<div class="app-shell">
  {#if mobileMenu}<button
      class="mobile-overlay"
      aria-label="Закрыть меню"
      onclick={() => (mobileMenu = false)}
    ></button>{/if}
  <aside class={["sidebar", { "mobile-open": mobileMenu }]}>
    <button class="brand" onclick={() => navigate("home")}>
      <span class="brand-mark">
        <Sigma size={23} strokeWidth={2.2} />
      </span><span>
        <strong>Логика</strong><small>Подготовка к экзамену</small>
      </span>
    </button>
    <nav aria-label="Основное меню">
      {#each nav as item}
        <button
          class={[
            "nav-item",
            {
              active:
                screen === item.id ||
                (screen === "ticket" && item.id === "tickets") ||
                (screen === "game" && item.id === "training"),
            },
          ]}
          onclick={() => navigate(item.id)}
        >
          <item.icon size={19} strokeWidth={1.8} /><span>
            {item.title}
          </span>{#if screen === item.id}<span class="nav-indicator"
            ></span>{/if}
        </button>
      {/each}
    </nav>
    <div class="sidebar-bottom">
      <div class="sidebar-progress">
        <div class="sidebar-progress-title">
          <span>Подготовка</span><strong>{totalPercent}%</strong>
        </div>
        <div class="progress-track">
          <span style:width={`${totalPercent}%`}></span>
        </div>
        <p>{solved} из {exercises.length} заданий освоено</p>
      </div>
      <div class="sidebar-footer">
        <div class="avatar"><GraduationCap size={19} /></div>
        <div>
          <strong>Математическая логика</strong><small>
            21 экзаменационный билет
          </small>
        </div>
      </div>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <div class="topbar-title">
        <button
          class="icon-button mobile-toggle"
          aria-label="Открыть меню"
          onclick={() => (mobileMenu = true)}
        >
          <Menu size={23} />
        </button><span>
          Математическая логика
        </span>{#if screen !== "home"}<ChevronRight size={15} /><span
            class="topbar-current"
          >
            {screen === "ticket"
              ? `Билет ${activeTicket}`
              : screen === "game"
                ? "Тренировка"
                : nav.find((item) => item.id === screen)?.title}
          </span>{/if}
      </div>
      <div class="topbar-right">
        <span class="streak">
          <Flame size={18} />
          {streak(progress.days)} дн. подряд
        </span><button
          class="icon-button"
          aria-label="Мой прогресс"
          title="Мой прогресс"
          onclick={() => navigate("progress")}
        >
          <BarChart3 size={20} />
        </button>
      </div>
    </header>

    <div class="page-content">
      {#if screen === "home"}
        <div class="page-heading home-heading">
          <div>
            <p class="eyebrow">Математическая логика</p>
            <h1>Подготовка к экзамену<span class="heading-dot">.</span></h1>
            <p>Учите билеты в своём темпе и закрепляйте знания на практике.</p>
          </div>
          <button
            class="secondary-button exam-top"
            onclick={() => navigate("exam")}
          >
            <ClipboardCheck size={18} /> Пробный экзамен
          </button>
        </div>
        <div class="dashboard-stats">
          <div class="stat-card">
            <span class="stat-icon violet"><BookOpen size={20} /></span>
            <div>
              <span class="stat-label">Билеты освоены</span>
              <div class="stat-value">{mastered}<span> / 21</span></div>
            </div>
            <div class="stat-mini">
              <div class="progress-track">
                <span style:width={`${(mastered / 21) * 100}%`}></span>
              </div>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon green"><Target size={20} /></span>
            <div>
              <span class="stat-label">Задания решены</span>
              <div class="stat-value">
                {solved}<span> / {exercises.length}</span>
              </div>
            </div>
            <div class="stat-mini">
              <div class="progress-track green-track">
                <span style:width={`${totalPercent}%`}></span>
              </div>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon amber"><Flame size={21} /></span>
            <div>
              <span class="stat-label">Точность ответов</span>
              <div class="stat-value">{accuracy}<span>%</span></div>
            </div>
            <div class="stat-mini muted">{attempts} попыток</div>
          </div>
        </div>
        <div class="continue-card">
          <div class="continue-content">
            <div class="continue-label">
              <span class="pulse-dot"></span>{inProgress
                ? "Продолжите подготовку"
                : "Начните подготовку"}
            </div>
            <h2>Билет {recommended.id}. {recommended.shortTitle}</h2>
            <p>{recommended.title}</p>
            <div class="continue-actions">
              <button
                class="primary-button light-button"
                onclick={() => start("mixed", recommended.id)}
              >
                <Play size={16} fill="currentColor" /> Начать тренировку
              </button><button
                class="continue-link"
                onclick={() => openTicket(recommended.id)}
              >
                Читать конспект <ArrowRight size={15} />
              </button>
            </div>
          </div>
          <div class="continue-art" aria-hidden="true">
            <div class="orbit-ring ring-one"></div>
            <div class="orbit-ring ring-two"></div>
            <div class="orbit-ring ring-three"></div>
            <span class="art-symbol art-1">∀</span><span
              class="art-symbol art-2"
            >
              →
            </span><span class="art-symbol art-3">∃</span><span
              class="art-center"
            >
              Φ
            </span><span class="art-symbol art-4">¬</span>
          </div>
        </div>
        <div class="section-heading">
          <div>
            <h2>Режимы тренировок</h2>
            <p>Закрепляйте материал разными способами</p>
          </div>
          <button class="text-button" onclick={() => navigate("training")}>
            Все режимы <ArrowRight size={16} />
          </button>
        </div>
        <div class="mode-grid home-modes">
          {#each modes as m}{@render modeCard(m, true)}{/each}
        </div>
        <button
          class="mode-card full-rewrite-mode"
          onclick={() => openRewrite()}
        >
          <span class="mode-icon violet"><FilePenLine size={22} /></span>
          <span class="mode-info">
            <strong>Переписывание полного ответа</strong><span>
              Все определения, формулы, таблицы и доказательства по частям. {rewriteDone}
              / {rewriteTotal} частей освоено.
            </span>
          </span>
          <ArrowUpRight size={17} class="mode-arrow" />
        </button>
        <div class="section-heading">
          <div>
            <h2>Экзаменационные билеты</h2>
            <p>21 билет · 4 раздела</p>
          </div>
          <button class="text-button" onclick={() => navigate("tickets")}>
            Все билеты <ArrowRight size={16} />
          </button>
        </div>
        <div class="ticket-list">
          {#each tickets.slice(0, 5) as t}{@render ticketRow(t)}{/each}
        </div>
      {:else if screen === "tickets"}
        <div class="page-heading">
          <div>
            <p class="eyebrow">Изучение</p>
            <h1>Экзаменационные билеты</h1>
            <p>Полные ответы, формулировки, доказательства и источники.</p>
          </div>
          <span class="count-pill">{tickets.length} билет</span>
        </div>
        <div class="filter-panel">
          <label class="search-field">
            <Search size={19} /><input
              type="search"
              placeholder="Поиск по номеру или теме…"
              bind:value={search}
            />
          </label><label class="select-field">
            <span>Прогресс</span><select bind:value={statusFilter}>
              <option value="all">Все билеты</option><option value="new">
                Не начаты
              </option><option value="active">В процессе</option><option
                value="mastered"
              >
                Освоены
              </option>
            </select><ChevronDown size={16} />
          </label>
        </div>
        <div class="topic-tabs">
          <button
            class={{ current: topicFilter === -1 }}
            onclick={() => (topicFilter = -1)}
          >
            Все темы
          </button>{#each topics as topic, i}<button
              class={{ current: topicFilter === i }}
              onclick={() => (topicFilter = i)}
            >
              <span class="tiny-dot {topic.color}"></span>{topic.title}
            </button>{/each}
        </div>
        {#if filtered.length === 0}<div class="empty-state">
            <Search size={30} />
            <h3>Билеты не найдены</h3>
            <p>Измените поисковый запрос или фильтр.</p>
            <button
              class="secondary-button"
              onclick={() => {
                search = "";
                topicFilter = -1;
                statusFilter = "all";
              }}
            >
              Сбросить фильтры
            </button>
          </div>{:else}
          {#each topics as topic, i}{#if filtered.some((t) => t.topic === i)}<div
                class="topic-heading"
              >
                <span class="topic-marker {topic.color}"></span>
                <h2>{topic.title}</h2>
                <span>{filtered.filter((t) => t.topic === i).length} бил.</span>
              </div>
              <div class="ticket-list">
                {#each filtered.filter((t) => t.topic === i) as t}{@render ticketRow(
                    t,
                  )}{/each}
              </div>{/if}{/each}
        {/if}
      {:else if screen === "ticket"}
        <button
          class="text-button back-link"
          onclick={() => navigate("tickets")}
        >
          <ChevronLeft size={18} /> Все билеты
        </button>
        <div class="ticket-detail-layout">
          <article class="study-card">
            <div class="article-heading">
              <span class="tag {topics[selectedTicket.topic].color}">
                Билет {selectedTicket.id}
              </span><span class="difficulty {selectedTicket.difficulty}">
                <span class="tiny-dot"></span>{difficultyNames[
                  selectedTicket.difficulty
                ]}
              </span>
              <h1>{selectedTicket.title}</h1>
              <p>{topics[selectedTicket.topic].title}</p>
            </div>
            <div class="study-content">{@html selectedTicket.html}</div>
            <div class="article-footer">
              <button
                class="secondary-button"
                disabled={selectedTicket.id === 1}
                onclick={() => openTicket(selectedTicket.id - 1)}
              >
                <ChevronLeft size={18} /> Предыдущий
              </button><button
                class="primary-button"
                onclick={() => {
                  markRead(selectedTicket.id);
                  if (selectedTicket.id < tickets.length)
                    openTicket(selectedTicket.id + 1);
                  else navigate("tickets");
                }}
              >
                <Check size={17} /> Прочитано {selectedTicket.id <
                tickets.length
                  ? "и дальше"
                  : ""}
              </button>
            </div>
          </article>
          <aside class="detail-side">
            <div class="detail-progress panel">
              <h3>Прогресс билета</h3>
              <strong class="detail-percent">
                {ticketPercent(selectedTicket.id)}%
              </strong>
              <div class="progress-track">
                <span style:width={`${ticketPercent(selectedTicket.id)}%`}
                ></span>
              </div>
              <p>
                {ticketCounts[selectedTicket.id].solved} из {ticketCounts[
                  selectedTicket.id
                ].total} заданий освоено
              </p>
              <button
                class="primary-button full-width"
                onclick={() => start("mixed", selectedTicket.id)}
              >
                <Play size={16} /> Все задания билета
              </button><button
                class="secondary-button full-width"
                onclick={() => markRead(selectedTicket.id)}
                disabled={progress.read.includes(selectedTicket.id)}
              >
                <Check size={16} />
                {progress.read.includes(selectedTicket.id)
                  ? "Конспект прочитан"
                  : "Отметить прочитанным"}
              </button>
            </div>
            <div class="panel ticket-practice">
              <h3>Тренировки билета</h3>
              <button onclick={() => openRewrite(selectedTicket.id)}>
                <span class="small-icon violet">
                  <FilePenLine size={17} />
                </span><span>
                  Переписать полный ответ <small>
                    {rewriteStats[selectedTicket.id - 1].done}/{rewriteStats[
                      selectedTicket.id - 1
                    ].total} частей
                  </small>
                </span><ChevronRight size={16} />
              </button>
              {#each modes as m}<button
                  onclick={() => start(m.id, selectedTicket.id)}
                >
                  <span class="small-icon {m.color}">
                    <m.icon size={17} />
                  </span><span>{m.title}</span><ChevronRight size={16} />
                </button>{/each}<button
                onclick={() => newExam(selectedTicket.id)}
              >
                <span class="small-icon violet">
                  <ClipboardCheck size={17} />
                </span><span>Проверить себя</span><ChevronRight size={16} />
              </button>
            </div>
          </aside>
        </div>
      {:else if screen === "training"}
        <div class="page-heading">
          <div>
            <p class="eyebrow">Практика</p>
            <h1>Тренировки</h1>
            <p>Выберите билет или тренируйте все темы вместе.</p>
          </div>
        </div>
        <div class="training-controls panel">
          <label>
            <span>Билет</span><select bind:value={practiceTicket}>
              <option value={0}>Все 21 билет</option>{#each tickets as t}<option
                  value={t.id}
                >
                  №{t.id} · {t.shortTitle}
                </option>{/each}
            </select>
          </label><label>
            <span>Длина тренировки</span><select bind:value={sessionSize}>
              <option value={5}>5 заданий</option><option value={10}>
                10 заданий
              </option><option value={21}>21 задание</option><option value={0}>
                Все доступные
              </option>
            </select>
          </label>
        </div>
        <div class="mixed-card">
          <span class="mode-icon violet"><Shuffle size={24} /></span>
          <div>
            <h2>Смешанная тренировка</h2>
            <p>Задания всех типов. Сначала — то, что ещё не освоено.</p>
          </div>
          <button class="primary-button" onclick={() => start("mixed")}>
            <Play size={17} fill="currentColor" /> Начать
          </button>
        </div>
        <div class="section-heading">
          <div>
            <h2>Выберите режим</h2>
            <p>Каждый режим работает с материалом выбранного билета.</p>
          </div>
        </div>
        <div class="mode-grid training-modes">
          {#each modes as m}{@render modeCard(m)}{/each}
        </div>
        <button
          class="mode-card full-rewrite-mode"
          onclick={() => openRewrite(practiceTicket || progress.rewriteTicket)}
        >
          <span class="mode-icon violet"><FilePenLine size={22} /></span>
          <span class="mode-info">
            <strong>Переписывание полного ответа</strong><span>
              Отрабатывайте весь конспект последовательно с проверкой текста и
              математическим редактором.
            </span>
          </span>
          <ArrowUpRight size={17} class="mode-arrow" />
        </button>
        <div class="study-tip">
          <Sparkles size={21} />
          <div>
            <strong>Повторяйте слабые места</strong>
            <p>
              Задания, на которые ещё не ответили верно, появляются в начале
              тренировок. Любой ответ обновляет прогресс.
            </p>
          </div>
        </div>
      {:else if screen === "game"}
        {#key sessionKey}<Game
            {queue}
            onResult={result}
            onClose={() => navigate("training")}
            onRestart={() => start(currentMode, gameScope, gameLimit)}
          />{/key}
      {:else if screen === "rewrite"}
        {#key progress.rewriteTicket}
          <FullRewrite
            ticketId={progress.rewriteTicket}
            record={progress.rewrites[progress.rewriteTicket] ?? emptyRewrite()}
            onTicket={openRewrite}
            onUpdate={updateRewrite}
            onComplete={addDay}
            onClose={() => openTicket(progress.rewriteTicket)}
          />
        {/key}
      {:else if screen === "exam"}
        <div class="page-heading">
          <div>
            <p class="eyebrow">Самопроверка</p>
            <h1>Пробный экзамен</h1>
            <p>
              Один билет — один вопрос. Вспомните полный ответ и сравните с
              конспектом.
            </p>
          </div>
        </div>
        {#if !examTicket}<section class="exam-intro panel">
            <span class="exam-large-icon"><ClipboardCheck size={36} /></span>
            <h2>Вытяните билет</h2>
            <p>
              Вы ответите на один случайный экзаменационный вопрос без
              подсказок. После ответа сможете свериться с полным конспектом и
              самостоятельно оценить себя.
            </p>
            <button class="primary-button" onclick={() => newExam()}>
              <Shuffle size={18} /> Случайный билет
            </button>
            <div class="exam-select">
              <label for="exam-choice">
                Или выберите конкретный билет
              </label><select
                id="exam-choice"
                onchange={(event) => {
                  if (Number(event.currentTarget.value))
                    newExam(Number(event.currentTarget.value));
                }}
              >
                <option value="0">
                  Выбрать билет…
                </option>{#each tickets as t}<option value={t.id}>
                    №{t.id} · {t.shortTitle}
                  </option>{/each}
              </select>
            </div>
          </section>{:else}
          <section class="game-card exam-card">
            <div class="game-meta">
              <span class="tag violet">Билет {examTicket.id}</span><button
                class="text-button"
                onclick={() => {
                  examId = 0;
                  examRevealed = false;
                }}
              >
                Выбрать другой <Shuffle size={16} />
              </button>
            </div>
            <h2>{examTicket.title}</h2>
            <p class="muted">Ответьте вслух или запишите ответ ниже.</p>
            <textarea
              class="copy-input"
              rows="7"
              placeholder="Ваш ответ или план доказательства…"
              bind:value={examAnswer}
              disabled={examRevealed}></textarea>{#if !examRevealed}<button
                class="primary-button"
                onclick={() => (examRevealed = true)}
              >
                Сверить с конспектом <ArrowRight size={17} />
              </button>{:else}<div class="study-content exam-notes">
                {@html examTicket.html}
              </div>
              {#if examRated === null}<div class="game-actions">
                  <button
                    class="secondary-button"
                    onclick={() => rateExam(false)}
                  >
                    <X size={18} /> Нужно повторить
                  </button><button
                    class="primary-button"
                    onclick={() => rateExam(true)}
                  >
                    <Check size={18} /> Ответил уверенно
                  </button>
                </div>{:else}<div class={["feedback", { success: examRated }]}>
                  <CircleCheck size={21} />
                  <div>
                    <strong>
                      {examRated
                        ? "Билет сдан!"
                        : "Билет отмечен для повторения"}
                    </strong>
                    <p>Самооценка сохранена в прогрессе экзаменов.</p>
                  </div>
                </div>
                <button class="primary-button" onclick={() => newExam()}>
                  <Shuffle size={18} /> Следующий билет
                </button>{/if}{/if}
          </section>
        {/if}
      {:else if screen === "progress"}
        <div class="page-heading">
          <div>
            <p class="eyebrow">Статистика</p>
            <h1>Мой прогресс</h1>
            <p>
              Отслеживайте освоенные билеты, точность и темы для повторения.
            </p>
          </div>
        </div>
        <div class="dashboard-stats">
          <div class="stat-card">
            <span class="stat-icon violet"><BookOpen size={21} /></span>
            <div>
              <span class="stat-label">Билеты освоены</span>
              <div class="stat-value">{mastered}<span> / 21</span></div>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon green"><Target size={21} /></span>
            <div>
              <span class="stat-label">Верные задания</span>
              <div class="stat-value">
                {solved}<span> / {exercises.length}</span>
              </div>
            </div>
          </div>
          <div class="stat-card">
            <span class="stat-icon amber"><Flame size={21} /></span>
            <div>
              <span class="stat-label">Точность</span>
              <div class="stat-value">{accuracy}<span>%</span></div>
            </div>
          </div>
        </div>
        <div class="progress-grid">
          <section class="panel progress-panel">
            <h2>Освоение разделов</h2>
            {#each topicStats as topic}
              <div class="progress-item">
                <div>
                  <span>
                    <span class="tiny-dot {topic.color}"></span>{topic.title}
                  </span><strong>{topic.done} / {topic.total}</strong>
                </div>
                <div class="progress-track">
                  <span
                    class={topic.color}
                    style:width={`${(topic.done / topic.total) * 100}%`}
                  ></span>
                </div>
              </div>{/each}
          </section>
          <section class="panel progress-panel">
            <h2>Режимы тренировок</h2>
            {#each modeStats as m}
              <div class="progress-item">
                <div>
                  <span>
                    <span class="tiny-dot {m.color}"></span>{m.title}
                  </span><strong>{m.done} / {m.total}</strong>
                </div>
                <div class="progress-track">
                  <span
                    class={m.color}
                    style:width={`${(m.done / m.total) * 100}%`}
                  ></span>
                </div>
              </div>{/each}
          </section>
        </div>
        <section class="panel exam-stats">
          <span class="stat-icon violet"><ClipboardCheck size={22} /></span>
          <div>
            <h3>Пробные экзамены</h3>
            <p>
              {Object.values(progress.exams).reduce(
                (sum, record) => sum + record.attempts,
                0,
              )} попыток · {Object.values(progress.exams).filter(
                (record) => record.lastCorrect,
              ).length} билетов сданы уверенно
            </p>
          </div>
          <button class="secondary-button" onclick={() => navigate("exam")}>
            Пройти экзамен <ArrowRight size={16} />
          </button>
        </section>
        <section class="panel exam-stats rewrite-stats">
          <span class="stat-icon violet"><FilePenLine size={22} /></span>
          <div>
            <h3>Переписывание полных ответов</h3>
            <p>
              {rewrittenTickets} из 21 билетов переписано · {rewriteDone} / {rewriteTotal}
              частей освоено
            </p>
            <div class="progress-track">
              <span
                style:width={`${(rewriteDone / (rewriteTotal || 1)) * 100}%`}
              ></span>
            </div>
          </div>
          <button class="secondary-button" onclick={() => openRewrite()}>
            Продолжить <ArrowRight size={16} />
          </button>
        </section>
        <div class="section-heading">
          <div>
            <h2>Прогресс по билетам</h2>
            <p>Освоение учитывает последний результат каждого задания.</p>
          </div>
        </div>
        <div class="ticket-list">
          {#each tickets as t}{@render ticketRow(t)}{/each}
        </div>
        <div class="reset-progress">
          <span class="muted">Данные хранятся в этом браузере.</span><button
            class="text-button danger"
            onclick={() => (resetDialog = true)}
          >
            <RotateCcw size={16} /> Сбросить прогресс
          </button>
        </div>
      {/if}
    </div>
  </main>
</div>

{#if resetDialog}<div class="modal-backdrop" role="presentation">
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-label="Сбросить прогресс"
    >
      <h2>Сбросить прогресс?</h2>
      <p>
        Все сохранённые результаты тренировок, прочитанные билеты и самооценки
        экзамена будут удалены.
      </p>
      <div class="game-actions">
        <button class="secondary-button" onclick={() => (resetDialog = false)}>
          Отмена
        </button><button class="danger-button" onclick={reset}>Сбросить</button>
      </div>
    </div>
  </div>{/if}
