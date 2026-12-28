<script lang="ts">
  import { onMount } from "svelte";
  import { pushState } from "$app/navigation";
  import { tickets, topics } from "$lib/tickets";
  import { lessons, board, oral, schedule, status } from "$lib/study";
  import {
    exercises,
    modes,
    shuffled,
    type Exercise,
    type Mode,
  } from "$lib/exercises";
  import {
    emptyActivity,
    emptyProgress,
    emptyRewrite,
    loadProgress,
    localDay,
    recordAttempt,
    streak,
    STORAGE_KEY,
  } from "$lib/progress";
  import { rewriteParts } from "$lib/rewrite";
  import Studios from "$lib/Studios.svelte";
  import DailyGoal from "$lib/DailyGoal.svelte";
  import Activity from "$lib/Activity.svelte";
  import Tableau from "$lib/Tableau.svelte";
  import Lab from "$lib/Lab.svelte";
  import ProofStudio from "$lib/ProofStudio.svelte";
  import { paths, readyForBoard } from "$lib/proofCourse";
  import Functions from "$lib/Functions.svelte";
  import { units, startFor } from "$lib/functions";
  import Orbit from "$lib/Orbit.svelte";
  import {
    Route,
    Home,
    BookOpen,
    GraduationCap,
    Dumbbell,
    ChartNoAxesColumn,
    GitFork,
    Presentation,
    MessagesSquare,
    CircleAlert,
    Layers,
    Sigma,
    TextCursorInput,
    ListOrdered,
    PencilLine,
    FileText,
    NotebookPen,
    Sun,
    Moon,
    ArrowRight,
    ArrowUpRight,
    ArrowLeft,
    Shuffle,
    ChevronRight,
    ChevronLeft,
    Check,
    Bookmark,
    RotateCcw,
  } from "lucide-svelte";
  import Recall from "$lib/Recall.svelte";
  import Game from "$lib/Game.svelte";
  import FullRewrite from "$lib/FullRewrite.svelte";

  const practiceIcons = {
    board: Presentation,
    question: MessagesSquare,
    wrong: CircleAlert,
    mixed: Shuffle,
    cards: Layers,
    formula: Sigma,
    gaps: TextCursorInput,
    proof: ListOrdered,
    copy: PencilLine,
    course: Route,
  };
  const nav = [
    ["home", "Главная", Home],
    ["tickets", "Билеты", BookOpen],
    ["functions", "Функции", Route],
    ["training", "Практика", Dumbbell],
    ["exam", "Экзамен", GraduationCap],
    ["progress", "Прогресс", ChartNoAxesColumn],
  ] as const;
  const tabs = ["На пальцах", "План", "На экзамен", "Подробнее"];
  const num = (n: number) => String(n).padStart(2, "0");
  const all = [...exercises, ...board, ...oral];
  let progress = $state(emptyProgress()),
    ready = $state(false),
    saveError = $state(false),
    today = $state(localDay());
  let screen = $state("home"),
    id = $state(1),
    tab = $state(2),
    search = $state(""),
    topic = $state(-1),
    filter = $state(""),
    scope = $state(0),
    limit = $state(10);
  let queue = $state<Exercise[]>([]),
    session = $state(0);
  let scale = $state(0),
    light = $state(false),
    preview = $state(0),
    chapter = $state(-1);

  function adjustSize(step: number) {
    scale = Math.min(3, Math.max(-2, scale + step));
    try {
      localStorage.setItem("logic-scale", String(scale));
    } catch {}
  }
  function toggleTheme() {
    light = !light;
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", light ? "#f8f6f1" : "#14151b");
    try {
      localStorage.setItem("logic-theme", light ? "light" : "dark");
    } catch {}
  }
  function browse(delta: number) {
    const n = delta
      ? (pick.id - 1 + delta + tickets.length) % tickets.length
      : shuffled(stats.filter((t) => t.id !== pick.id))[0].id - 1;
    preview = n + 1;
    chapter = stats[n].topic;
  }
  let active = $derived(
    (
      {
        ticket: "tickets",
        rewrite: "training",
        recall: "training",
        game: "training",
        oral: "exam",
        summary: "tickets",
        tableau: "training",
        lab: "functions",
        proofs: "functions",
      } as Record<string, string>
    )[screen] ?? screen,
  );
  let current = $derived(tickets[id - 1]),
    lesson = $derived(lessons[id - 1]);
  let stats = $derived(
    tickets.map((t) => {
      const items = all.filter((e) => e.ticket === t.id);
      const completed = progress.rewrites[t.id]?.completed ?? [];
      const review = progress.reviews[t.id];
      return {
        ...t,
        state: status(progress, t.id, today),
        review,
        solved: items.filter((e) => progress.answers[e.id]?.lastCorrect).length,
        total: items.length,
        errors: items.filter(
          (e) => progress.answers[e.id]?.lastCorrect === false,
        ).length,
        written: rewriteParts[t.id].filter((part) =>
          completed.includes(part.id),
        ).length,
      };
    }),
  );
  let due = $derived(
    stats
      .filter((t) => t.state === "Повторить")
      .sort((a, b) => a.review.due.localeCompare(b.review.due)),
  );
  let weak = $derived(
    stats
      .filter((t) => t.errors && !due.includes(t))
      .sort((a, b) => b.errors - a.errors),
  );
  let next = $derived(stats.find((t) => t.state === "Новый"));
  let pick = $derived(
    stats[preview - 1] ??
      due[0] ??
      weak[0] ??
      (stats[progress.lastTicket - 1]?.state === "В работе"
        ? stats[progress.lastTicket - 1]
        : undefined) ??
      stats.find((t) => t.state === "В работе") ??
      next ??
      stats.find((t) => t.state !== "Подтверждён") ??
      stats[progress.lastTicket - 1] ??
      stats[0],
  );
  let recommendation = $derived(
    pick.state === "Повторить"
      ? "Повторить сегодня"
      : pick.errors
        ? "Разобрать ошибки"
        : pick.state === "Новый"
          ? "Изучить новый билет"
          : pick.state === "В работе"
            ? "Продолжить изучение"
            : "Ответить по памяти",
  );
  function recommended() {
    if (pick.state === "Повторить") show("recall", pick.id);
    else if (pick.errors) start("wrong", pick.id, 0);
    else
      show(
        ["Новый", "В работе"].includes(pick.state) ? "ticket" : "recall",
        pick.id,
      );
  }
  let coverTitle = $derived(pick.shortTitle);
  let section = $derived(chapter >= 0 ? chapter : pick.topic);
  let sectionItems = $derived(stats.filter((t) => t.topic === section));
  let needsReview = $derived([...due, ...weak].filter((t) => t.id !== pick.id));
  let filtered = $derived(
    stats.filter(
      (t) =>
        (!filter || t.state === filter) &&
        (topic < 0 || t.topic === topic) &&
        (num(t.id) + " " + t.title + " " + t.shortTitle)
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    ),
  );
  let records = $derived(Object.values(progress.answers));
  let attempts = $derived(records.reduce((s, r) => s + r.attempts, 0));
  let correct = $derived(records.reduce((s, r) => s + r.correct, 0));
  let checked = $derived(stats.filter((t) => t.state === "Подтверждён").length);
  let reset = $state<HTMLDialogElement>();

  let courseIndex = $derived(
    Math.max(
      0,
      units.findIndex((u) => u.id === progress.course.current),
    ),
  );
  function completeUnit(unit: string) {
    if (!progress.course.done.includes(unit)) {
      day().lessons++;
      progress.course.done.push(unit);
    }
  }
  function show(
    view: string,
    target = view === "functions" ? courseIndex + 1 : 1,
    write = true,
  ) {
    if (view === "functions") progress.course.current = units[target - 1].id;
    screen = view;
    id = target;
    tab = 2;
    if (view !== "home") {
      preview = 0;
      chapter = -1;
    }
    if (view === "ticket") progress.lastTicket = id;
    if (view === "rewrite") progress.rewriteTicket = id;
    window.scrollTo(0, 0);
    if (write) {
      const hash =
        "#" +
        view +
        ([
          "ticket",
          "recall",
          "rewrite",
          "oral",
          "functions",
          "proofs",
        ].includes(view)
          ? "/" + target
          : "");
      if (location.hash !== hash) pushState(hash, {});
    }
  }
  function restore() {
    const [view, part] = location.hash.slice(1).split("/");
    if (view === "proofs") {
      show(view, paths[Number(part) - 1] ? Number(part) : 0, false);
      return;
    }
    if (view === "functions" && units[Number(part) - 1]) {
      show(view, Number(part), false);
      return;
    }
    if (
      ["ticket", "recall", "rewrite", "oral"].includes(view) &&
      tickets[Number(part) - 1]
    )
      show(view, Number(part), false);
    else
      show(
        nav.some(([key]) => key === view) ||
          ["summary", "lab", "tableau"].includes(view) ||
          (view === "game" && queue.length)
          ? view
          : "home",
        view === "functions" ? courseIndex + 1 : 1,
        false,
      );
  }
  onMount(() => {
    try {
      progress = loadProgress(localStorage.getItem(STORAGE_KEY));
    } catch {
      saveError = true;
    }
    try {
      const size = Number(localStorage.getItem("logic-scale"));
      if (Number.isInteger(size) && size >= -2 && size <= 3) scale = size;
    } catch {}
    light = document.documentElement.dataset.theme === "light";
    restore();
    ready = true;
    const clock = setInterval(() => (today = localDay()), 30000);
    window.addEventListener("popstate", restore);
    return () => {
      clearInterval(clock);
      window.removeEventListener("popstate", restore);
    };
  });
  $effect(() => {
    if (ready) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
        saveError = false;
      } catch {
        saveError = true;
      }
    }
  });
  function day() {
    today = localDay();
    if (!progress.days.includes(today)) progress.days.push(today);
    if (!progress.activity[today]) progress.activity[today] = emptyActivity();
    return progress.activity[today];
  }
  function mark() {
    if (!progress.read.includes(id)) {
      day().reading++;
      progress.read.push(id);
    }
  }
  function result(e: Exercise, correct: boolean) {
    const activity = day();
    activity.exercises++;
    if (correct) activity.correct++;
    progress.answers[e.id] = recordAttempt(progress.answers[e.id], correct);
    if (!correct && e.mode !== "copy" && progress.reviews[e.ticket]?.level)
      progress.reviews[e.ticket] = schedule(progress.reviews[e.ticket], false);
  }
  function rate(ok: boolean) {
    day().reviews++;
    if (!progress.read.includes(id)) progress.read.push(id);
    progress.reviews[id] = schedule(progress.reviews[id], ok);
    if (screen === "oral")
      progress.exams[id] = recordAttempt(progress.exams[id], ok);
  }
  function draw() {
    session++;
    show(
      "oral",
      shuffled(tickets.filter((t) => screen !== "oral" || t.id !== id))[0].id,
    );
  }
  type Kind = Mode | "course" | "mixed" | "board" | "question" | "wrong";
  let kind: Kind = "mixed",
    lastScope = 0,
    lastLimit = 0;
  function pool(mode: Kind, n: number) {
    const list =
      mode === "wrong"
        ? all.filter((e) => progress.answers[e.id]?.lastCorrect === false)
        : mode === "course"
          ? board.filter((e) => readyForBoard(e.id, progress.course.done))
          : mode === "board"
            ? board
            : mode === "question"
              ? oral
              : exercises.filter((e) =>
                  mode === "mixed" ? e.mode !== "copy" : e.mode === mode,
                );
    return list.filter((e) => !n || e.ticket === n);
  }
  function start(mode: Kind, n = scope, size = limit) {
    const rank = (e: Exercise) =>
      progress.answers[e.id]?.lastCorrect === false
        ? 0
        : progress.answers[e.id]
          ? 2
          : 1;
    const items = shuffled(pool(mode, n)).sort((a, b) => rank(a) - rank(b));
    if (!items.length) {
      show("training");
      return;
    }
    kind = mode;
    lastScope = n;
    lastLimit = size;
    queue = items.slice(0, size || undefined);
    session++;
    show("game");
  }
  const practice: { id: Kind; title: string; subtitle: string }[] = [
    {
      id: "board",
      title: "У доски",
      subtitle: "Построения ПРФ и ЧРФ, ошибки и контрпримеры",
    },
    {
      id: "question",
      title: "А если…",
      subtitle: "Ответьте на дополнительные вопросы вслух",
    },
    {
      id: "wrong",
      title: "Работа над ошибками",
      subtitle: "Только задания с последней неудачной попыткой",
    },
    {
      id: "mixed",
      title: "Вперемешку",
      subtitle: "От определений до доказательств",
    },
    ...modes,
  ];
  let practiceItems = $derived(
    practice.map((m) => {
      const items = pool(m.id, scope);
      return {
        ...m,
        icon: practiceIcons[m.id],
        total: items.length,
        solved: items.filter((e) => progress.answers[e.id]?.lastCorrect).length,
      };
    }),
  );
  function resetProgress() {
    progress = emptyProgress();
    queue = [];
    scope = 0;
    filter = "";
    search = "";
    topic = -1;
    reset?.close();
    show("home");
  }
</script>

<svelte:head>
  <title>Понятнооо? · Математическая логика</title>
  <meta
    name="description"
    content="Подготовка по 21 билету. Конспект, задачи у доски и пробный экзамен."
  />
</svelte:head>

<header>
  <button
    class="brand"
    onclick={() => {
      chapter = -1;
      preview = 0;
      show("home");
    }}
    aria-label="Понятнооо? На главную"
  >
    <img src="/mark.svg" width="40" height="40" alt="" />Понятнооо?
  </button>
  <nav aria-label="Навигация">
    {#each nav as [key, title, Icon]}<button
        aria-current={active === key ? "page" : undefined}
        onclick={() => show(key)}
      >
        <Icon size={20} />{title}
      </button>{/each}
  </nav>
  <button
    class="theme"
    onclick={toggleTheme}
    title={light ? "Включить тёмную тему" : "Включить светлую тему"}
    aria-label={light ? "Включить тёмную тему" : "Включить светлую тему"}
  >
    {#if light}<Moon size={21} />{:else}<Sun size={22} />{/if}
  </button>
</header>
{#if saveError}<p role="alert">
    Браузер не смог сохранить прогресс. Перед закрытием скопируйте черновик.
  </p>{/if}
{#snippet indexRow(t: (typeof stats)[number], home = false)}
  <button
    class={["entry", { selected: home && t.id === pick.id }]}
    onclick={() => show("ticket", t.id)}
  >
    <span class="number">{num(t.id)}</span><strong>
      {t.shortTitle}
      {#if !home && t.shortTitle !== t.title}<span class="full-title">
          {t.title}
        </span>{/if}
    </strong>
    <span class={["state", { hot: t.state === "Повторить" }]}>
      {#if !home}{t.state}{/if}
      {#if home && t.id === pick.id}<Bookmark
          size={17}
          fill="currentColor"
        />{:else if t.state === "Повторить"}<RotateCcw
          size={17}
        />{:else if progress.read.includes(t.id)}<Check
          size={18}
        />{:else}<ArrowUpRight size={17} />{/if}
    </span>
  </button>
{/snippet}
{#snippet courseLink()}
  <button class="course-link" onclick={() => show("functions")}>
    <span class="course-icon"><Route size={27} /></span>
    <span class="course-name">
      <strong>Вычислимые функции с нуля</strong>
      <span>
        {progress.course.done.length || courseIndex
          ? "Урок " + num(courseIndex + 1) + " · " + units[courseIndex].title
          : "От первого числа до доказательств ПРФ, ЧРФ и ОРФ"}
      </span>
    </span>
    <span class="course-track">
      <span>{progress.course.done.length} из {units.length} уроков</span>
      <span class="ticks" aria-hidden="true">
        {#each units as u}<i
            class={{ learned: progress.course.done.includes(u.id) }}
          ></i>{/each}
      </span>
    </span>
    <span class="course-action">
      {progress.course.done.length === units.length
        ? "Повторить"
        : progress.course.done.length || courseIndex
          ? "Продолжить"
          : "Начать"}
      <ArrowRight size={18} />
    </span>
  </button>
  <button class="proof-link" onclick={() => show("proofs", 0)}>
    <PencilLine size={17} /> Доказательства с нуля
    <span>
      {Object.values(progress.proofs).filter((a) => a.level === "solo").length} из
      {paths.length} самостоятельно
    </span>
    {#if Object.values(progress.proofs).some((a) => a.due && a.due <= today)}<b>
        Пора повторить
      </b>{/if}<ArrowRight size={16} />
  </button>
{/snippet}
{#snippet goal()}
  <DailyGoal
    {progress}
    {today}
    confirmed={checked}
    due={due.length}
    streak={streak(progress.days)}
    update={(value) => (progress.goal = value)}
    open={screen === "progress" ? undefined : () => show("progress")}
  />
{/snippet}
<main class={{ front: screen === "home" }} style:--scale={scale}>
  {#if screen === "home"}
    <section class="focus">
      <div class="lead">
        <div class="locator">
          <button aria-label="Предыдущий билет" onclick={() => browse(-1)}>
            <ChevronLeft size={17} />
          </button>
          <span>Билет {num(pick.id)} <i>из {tickets.length}</i></span>
          <button aria-label="Следующий билет" onclick={() => browse(1)}>
            <ChevronRight size={17} />
          </button>
        </div>
        <div class="next-label">
          {preview ? "Выбранный билет" : "Следующее занятие"} · {topics[
            pick.topic
          ].title}
        </div>
        <h1 aria-live="polite" class={{ long: coverTitle.length > 62 }}>
          {coverTitle}
        </h1>
        <p class="lead-idea">{lessons[pick.id - 1].idea}</p>
        <div class="actions">
          <button class="primary-button go" onclick={recommended}>
            {recommendation}
            <ArrowRight size={19} />
          </button>
          <button class="shuffle" onclick={() => browse(0)}>
            <Shuffle size={17} /> Случайный билет
          </button>
        </div>
      </div>
      <div class="drawing"><Orbit ticket={pick.id} {light} /></div>
    </section>
    {@render goal()}
    <h2 class="studio-heading">Разобрать по шагам</h2>
    <Studios open={show} />
    {@render courseLink()}
    {#if needsReview.length}
      <section class="revisit">
        <h2>К повторению</h2>
        {#each needsReview.slice(0, 3) as t}<button
            onclick={() => show("recall", t.id)}
          >
            {num(t.id)} · {t.shortTitle}
            <ArrowRight size={15} />
          </button>{/each}
      </section>
    {/if}
    <section class="contents">
      <div class="chapters">
        <h2>Разделы курса</h2>
        <div class="chapter-list">
          {#each topics as part, i}
            <button aria-pressed={section === i} onclick={() => (chapter = i)}>
              <span>
                {["I", "II", "III", "IV"][i]}
              </span>{part.title}{#if section === i}<ArrowRight
                  size={17}
                />{/if}
            </button>
          {/each}
        </div>
      </div>
      <div class="selection">
        <div class="index-title">
          <span>
            Прочитано {sectionItems.filter((t) => progress.read.includes(t.id))
              .length} из {sectionItems.length}
          </span><button
            onclick={() => {
              search = "";
              topic = -1;
              filter = "";
              show("tickets");
            }}
          >
            Все билеты <ArrowUpRight size={16} />
          </button>
        </div>
        {#each sectionItems as t}{@render indexRow(t, true)}{/each}
      </div>
    </section>
  {:else if screen === "lab"}
    <div class="title bench-title">
      <h1>Схемы вычислений</h1>
      <button onclick={() => show("functions")}>
        К курсу <ArrowRight size={17} />
      </button>
    </div>
    <Lab learn={(n) => show("functions", n + 1)} />
  {:else if screen === "tableau"}
    <div class="title bench-title">
      <h1>Аналитические таблицы</h1>
      <button onclick={() => show("ticket", 2)}>
        Правила · Билет 02 <ArrowRight size={17} />
      </button>
    </div>
    <Tableau />
  {:else if screen === "proofs"}
    {#key id}
      <ProofStudio
        index={id - 1}
        records={progress.proofs}
        done={progress.course.done}
        {today}
        update={(key, a, completed) => {
          progress.proofs[key] = a;
          if (completed) day().writing++;
        }}
        open={(n) => show("proofs", n + 1)}
        lesson={(n) => show("functions", n + 1)}
        back={() => show("functions")}
      />
    {/key}
  {:else if screen === "functions"}
    {#key courseIndex}
      <Functions
        lab={() => show("lab")}
        index={courseIndex}
        done={progress.course.done}
        go={(n) => show("functions", n + 1)}
        complete={completeUnit}
        ticket={(n) => show("ticket", n)}
        proofs={progress.proofs}
        {today}
        open={(n) => show("proofs", n + 1)}
        boardCount={pool("course", 0).length}
        practice={() => start("course", 0, 10)}
      />
    {/key}
  {:else if screen === "tickets"}
    <div class="title">
      <h1>Билеты</h1>
      <button onclick={() => show("summary")}>Весь курс кратко</button>
    </div>
    <div class="filters">
      <input
        type="search"
        aria-label="Поиск билета"
        placeholder="Номер или тема"
        bind:value={search}
      />
      <select aria-label="Раздел" bind:value={topic}>
        <option value={-1}>Все разделы</option>{#each topics as t, i}<option
            value={i}
          >
            {t.title}
          </option>{/each}
      </select>
      <select aria-label="Состояние" bind:value={filter}>
        <option value="">
          Любая готовность
        </option>{#each ["Новый", "В работе", "Повторить", "Ответил сам", "Подтверждён", "Сверить заново"] as s}<option>
            {s}
          </option>{/each}
      </select>
    </div>
    {#each filtered as t}{@render indexRow(t)}{:else}<p>
        Нет подходящих билетов.
      </p>
      <button
        onclick={() => {
          search = "";
          filter = "";
          topic = -1;
        }}
      >
        Сбросить фильтры
      </button>{/each}
  {:else if screen === "summary"}
    <div class="title">
      <h1>Перед экзаменом</h1>
      <button onclick={() => show("tickets")}>Все билеты</button>
    </div>
    <p>
      Попробуйте восстановить ответ по плану, затем раскройте тему для сверки.
    </p>
    {#each stats as t}<details>
        <summary>{num(t.id)}　{t.shortTitle}</summary>
        <article class="study-content">
          {lessons[t.id - 1].plan.join(" → ")}{@html lessons[t.id - 1]
            .html}<button onclick={() => show("ticket", t.id)}>
            К билету →
          </button>
        </article>
      </details>{/each}
  {:else if screen === "ticket"}
    <div class="trail">
      <button onclick={() => show("tickets")}>
        <ArrowLeft size={16} /> Билеты
      </button><span>{topics[current.topic].title}</span>
      <div class="type-size">
        <button
          aria-label="Уменьшить текст"
          disabled={scale === -2}
          onclick={() => adjustSize(-1)}
        >
          А−
        </button>
        <button
          aria-label="Увеличить текст"
          disabled={scale === 3}
          onclick={() => adjustSize(1)}
        >
          А+
        </button>
      </div>
    </div>
    <div class="spread">
      <aside>
        <div class="folio">Билет {num(id)}</div>
        <button onclick={() => start("question", id, 1)}>Вопрос по теме</button>
        <button class="blank" onclick={() => show("recall", id)}>
          Чистый лист
        </button>
        <button onclick={() => start("mixed", id, 0)}>Тренировка</button>
        <button onclick={() => show("rewrite", id)}>Переписывание</button>
      </aside>
      <article class="reading">
        <div class="mobile-folio folio">Билет {num(id)}</div>
        <h1>{current.shortTitle}</h1>
        {#if current.shortTitle !== current.title}
          <p class="question-title">{current.title}</p>
        {/if}
        {#if id <= 5}
          <button class="lesson-link" onclick={() => show("tableau")}>
            <GitFork size={18} /> Построить аналитическую таблицу <ArrowRight
              size={16}
            />
          </button>
        {:else if id >= 14}
          <button
            class="lesson-link"
            onclick={() => show("functions", startFor(id) + 1)}
          >
            <Route size={18} /> Разобрать по шагам · {units[startFor(id)].title}
            <ArrowRight size={16} />
          </button>
        {/if}
        <div class="tabs">
          {#each tabs as label, i}<button
              aria-pressed={tab === i}
              onclick={() => (tab = i)}
            >
              {label}
            </button>{/each}
        </div>
        <div class="study-content">
          {#if tab === 0}<p class="gist">{lesson.idea}</p>
            <p>{lesson.example}</p>
            <h3>Проверьте себя</h3>
            {#each lesson.questions as q}<details>
                <summary>{q.prompt}</summary>
                <p>{q.answer}</p>
              </details>{/each}
          {:else if tab === 1}<ol>
              {#each lesson.plan as item}<li>{item}</li>{/each}
            </ol>
          {:else if tab === 2}
            {@html lesson.html}
          {:else}{@html current.html}{/if}
        </div>
        <div class="row">
          <button class="primary-button" onclick={() => show("recall", id)}>
            Ответить по памяти →
          </button>
          <button disabled={progress.read.includes(id)} onclick={mark}>
            {progress.read.includes(id)
              ? "Прочитано ✓"
              : "Отметить прочитанным"}
          </button>
        </div>
        <div class="title">
          {#if id > 1}<button onclick={() => show("ticket", id - 1)}>
              ← Билет {num(id - 1)}
            </button>{/if}
          {#if id < 21}<button onclick={() => show("ticket", id + 1)}>
              Билет {num(id + 1)} →
            </button>{/if}
        </div>
      </article>
    </div>
  {:else if screen === "training"}
    <div class="title">
      <h1>Практика</h1>
      <button onclick={draw}>Вытянуть билет</button>
    </div>
    <Studios open={show} />
    <h2>Тренировки</h2>
    <div class="filters">
      <select aria-label="По билету" bind:value={scope}>
        <option value={0}>Все билеты</option>{#each tickets as t}<option
            value={t.id}
          >
            {num(t.id)} · {t.shortTitle}
          </option>{/each}
      </select>
      <select aria-label="Размер занятия" bind:value={limit}>
        {#each [5, 10, 20, 0] as n}<option value={n}>
            {n ? "До " + n + " заданий" : "Все задания"}
          </option>{/each}
      </select>
    </div>
    <div class="mode-grid">
      {#each practiceItems as m}
        <button
          class="practice-card"
          disabled={!m.total}
          onclick={() => start(m.id)}
        >
          <span class="mode-symbol"><m.icon size={23} /></span>
          <strong>{m.title}</strong>
          <span class="description">{m.subtitle}</span>
          {#if m.id === "wrong"}
            <span class="amount">
              {m.total ? "Осталось исправить · " + m.total : "Ошибок нет"}
            </span>
          {:else if m.total}
            <span class="amount">
              Решено {m.solved} из {m.total}
              <span class="meter">
                <i style:width={(100 * m.solved) / m.total + "%"}></i>
              </span>
            </span>
          {:else}
            <span class="amount">Для этого билета нет заданий</span>
          {/if}
          <ArrowUpRight size={18} />
        </button>
      {/each}
    </div>
    <h2>Ответ целиком</h2>
    <button
      class="mode"
      onclick={() => show("recall", scope || due[0]?.id || pick.id)}
    >
      <b><FileText size={20} /> Чистый лист</b>
      <span>
        Ответ своими словами · билет {num(scope || due[0]?.id || pick.id)}
      </span>↗
    </button>
    <button
      class="mode"
      onclick={() => show("rewrite", scope || progress.rewriteTicket)}
    >
      <b><NotebookPen size={20} /> Полный ответ</b>
      <span>
        Переписывание с редактором формул · билет {num(
          scope || progress.rewriteTicket,
        )} · {stats[(scope || progress.rewriteTicket) - 1].written} из {rewriteParts[
          scope || progress.rewriteTicket
        ].length} частей
      </span>↗
    </button>
    {@render courseLink()}
  {:else if screen === "game"}
    {#key session}<Game
        {queue}
        onResult={result}
        onClose={() => show("training")}
        onRestart={() => start(kind, lastScope, lastLimit)}
      />{/key}
  {:else if screen === "rewrite"}
    <FullRewrite
      ticketId={id}
      record={progress.rewrites[id] ?? emptyRewrite()}
      onTicket={(n) => show("rewrite", n)}
      onUpdate={(r) => (progress.rewrites[id] = r)}
      onComplete={() => day().writing++}
      onClose={() => show("ticket", id)}
    />
  {:else if screen === "exam"}
    <article class="exam">
      <div>
        <div class="folio">Пробный экзамен</div>
        <h1>Тяните билет</h1>
        <p>
          Один случайный билет, вопрос по теме и задача на ЧРФ. После ответа
          сверьтесь с конспектом и оцените себя.
        </p>
        <button class="primary-button" onclick={draw}>
          Вытянуть билет <ArrowRight size={18} />
        </button>
        <small>
          Это тренировочный сценарий. Порядок вопросов на экзамене может
          отличаться.
        </small>
      </div>
      <div class="drawing"><Orbit ticket={8} {light} /></div>
    </article>
  {:else if screen === "recall" || screen === "oral"}
    {#key [screen, id, session].join("-")}
      <Recall
        {id}
        exam={screen === "oral"}
        draft={progress.drafts[id] ?? ""}
        onDraft={(v) => (progress.drafts[id] = v)}
        onRate={rate}
        read={() => show("ticket", id)}
        again={() => {
          if (screen === "oral") draw();
          else {
            session++;
            window.scrollTo(0, 0);
          }
        }}
      />
    {/key}
  {:else if screen === "progress"}
    <div class="title">
      <h1>Зачётка</h1>
      <button onclick={() => show("recall", due[0]?.id || pick.id)}>
        Ответить по памяти
      </button>
    </div>
    {@render goal()}
    <Activity
      {progress}
      {today}
      {stats}
      read={(n) => show("ticket", n)}
      retry={(n) => start("wrong", n, 0)}
      recall={(n) => show("recall", n)}
    />
    {@render courseLink()}
    <h2>Результаты по билетам</h2>
    <p class="folio totals">
      <span>К повторению · {due.length}</span>
      <span>Верных ответов · {correct} из {attempts}</span>
      <span>Дней подряд · {streak(progress.days)}</span>
    </p>
    <details>
      <summary>Как считается готовность?</summary>
      <p>
        Билет подтверждается после второго самостоятельного ответа в срок.
        Интервалы между повторениями — 1, 3, 7, 14 и 30 дней. «Чистый лист» и
        пробный экзамен влияют на срок. Ошибка в упражнении по теме возвращает
        проверенный билет в очередь на сегодня. Переписывание не влияет на срок.
      </p>
    </details>
    <div class="register">
      <table>
        <thead>
          <tr>
            <th>Билет</th><th>Самооценка</th><th>Повтор</th><th>Задания</th><th>
              Фрагменты
            </th><th>Экзамены</th>
          </tr>
        </thead>
        <tbody>
          {#each stats as t}
            <tr>
              <td>
                <button onclick={() => show("ticket", t.id)}>
                  {num(t.id)}　{t.shortTitle}
                </button>
              </td><td data-label="Самооценка">
                <button
                  class={{ hot: t.state === "Повторить" }}
                  onclick={() => show("recall", t.id)}
                >
                  {t.state}
                </button>
              </td>
              <td data-label="Повтор">
                {t.review?.due.split("-").reverse().join(".") ?? "—"}
              </td>
              <td data-label="Задания">{t.solved}/{t.total}</td><td
                data-label="Фрагменты"
              >
                <button onclick={() => show("rewrite", t.id)}>
                  {t.written}/{rewriteParts[t.id].length}
                </button>
              </td><td data-label="Экзамены">
                {progress.exams[t.id]
                  ? progress.exams[t.id].correct +
                    "/" +
                    progress.exams[t.id].attempts
                  : "—"}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <details>
      <summary>Результаты по режимам и разделам</summary>
      {#each practice.filter((m) => !["mixed", "wrong"].includes(m.id)) as m}<p>
          {m.title} · {pool(m.id, 0).filter(
            (e) => progress.answers[e.id]?.lastCorrect,
          ).length} / {pool(m.id, 0).length}
        </p>{/each}
      {#each topics as t, i}<p>
          {t.title} · подтверждено {stats.filter(
            (s) => s.topic === i && s.state === "Подтверждён",
          ).length} / {t.range[1] - t.range[0] + 1}
        </p>{/each}
    </details>
    <button class="danger" onclick={() => reset?.showModal()}>
      Сбросить прогресс
    </button>
    <dialog bind:this={reset}>
      <h2>Удалить прогресс?</h2>
      <p>Все результаты и черновики в этом браузере будут удалены.</p>
      <div class="row">
        <button onclick={() => reset?.close()}>Отмена</button><button
          class="danger"
          onclick={resetProgress}
        >
          Удалить
        </button>
      </div>
    </dialog>
  {/if}
</main>
