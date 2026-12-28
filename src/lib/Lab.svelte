<script lang="ts">
  import FunctionTrace from "./FunctionTrace.svelte";
  import { operations, units } from "./functions";
  import { simple, illustrated, oneInput, type Demo } from "./flow";
  import { ArrowRight } from "lucide-svelte";

  let { learn }: { learn: (i: number) => void } = $props();
  const groups: { title: string; items: Demo[] }[] = [
    {
      title: "Базис и подстановка",
      items: ["input", "zero", "inputs", "projection", "chain", "composition"],
    },
    {
      title: "Примитивная рекурсия",
      items: ["add", "mul", "twice", "pred", "sub", "pow", "sign", "fact"],
    },
    { title: "Минимизация", items: ["div", "root", "log", "stuck"] },
  ];
  const names = {
    ...simple,
    ...Object.fromEntries(
      Object.entries(operations).map(([k, v]) => [k, v[0]]),
    ),
  } as Record<Demo, string>;
  let op = $state<Demo>("add");
  let index = $derived(
    units.findIndex(
      (u) =>
        u.lab === op ||
        (!u.lab &&
          illustrated[u.id] === op &&
          !["repeat", "base", "step", "memory", "search", "mu"].includes(u.id)),
    ),
  );
  let recurrence = $derived(groups[1].items.includes(op));
  let unary = $derived(oneInput(op));
  let law = $derived(operations[op as keyof typeof operations]);
  const description: Record<Demo, string> = {
    input:
      "Функция p прибавляет единицу. Измените x и проследите за его значением.",
    zero: "O не получает аргументов. Её ответ 0 передадим в p, чтобы получить 1.",
    inputs:
      "В f(x,y) = y передаём пару. Выход зависит только от второго входа.",
    projection:
      "Нижний индекс выбирает место в тройке (4, 9, 6). Поменяйте номер места и сравните ответы.",
    chain:
      "Сначала вычислим внутреннее p(x), затем подставим его ответ во внешнее p. Вместе получится x + 2.",
    composition:
      "Вычислим y + 1. Проекция e₂² возьмёт второе число из пары, а p увеличит его на один.",
    add: "Стартуем с x. На каждом шаге прибавляем единицу к прежнему ответу z. После k шагов получим x + k.",
    mul: "Сумма без слагаемых равна 0. На каждом шаге добавляем x к накопленной сумме z.",
    sub: "Начинаем с x и повторяем предшественник d. Если дошли до нуля, дальше остаёмся на нуле.",
    pow: "Начинаем с 1 и умножаем на x. В этой схеме 0⁰ = 1.",
    pred: "Начинаем с 0. Чтобы получить число перед k + 1, возвращаем счётчик k.",
    twice: "Начинаем с x и дважды прибавляем один на каждом шаге.",
    sign: "Знак нуля равен нулю. Каждый следующий шаг возвращает 1 независимо от входов.",
    fact: "Берём обычный факториал с 0! = 1. Умножаем предыдущий результат z на следующий множитель k + 1.",
    div: "Нужно решить x · y = t. Подберите цель с точным частным, а потом увеличьте её на один.",
    root: "Ищем первый y, квадрат которого равен цели t. Попробуйте соседние цели 8 и 9.",
    log: "При основании x ≥ 2 ищем показатель y, для которого xʸ = t. Логарифм должен быть точным.",
    stuck:
      "Пусть g(0) = 2, g(1) не определено, а g(2) = 5. Посмотрите, почему последовательный поиск не найдёт 5.",
  };
</script>

<div class="bench">
  <aside>
    {#each groups as group}
      <h3>{group.title}</h3>
      {#each group.items as item}<button
          aria-pressed={op === item}
          onclick={() => (op = item)}
        >
          {names[item]}
        </button>{/each}
    {/each}
  </aside>
  <article>
    <select aria-label="Схема вычисления" bind:value={op}>
      {#each groups as group}<optgroup label={group.title}>
          {#each group.items as item}<option value={item}>
              {names[item]}
            </option>{/each}
        </optgroup>{/each}
    </select>
    <h2>{names[op]}</h2>
    <p>{description[op]}</p>
    {#key op}<FunctionTrace {op} />{/key}
    {#if recurrence}
      <details>
        <summary>Откуда берутся буквы и как доказать ПРФ?</summary>
        <p>
          Пусть F — функция, которую строим. {unary
            ? "У неё один вход — число шагов."
            : "Параметр x не меняется. Второй вход y задаёт число шагов."} Счётчик
          k показывает, сколько шагов уже сделали. Буква z обозначает прошлый ответ
          F({unary ? "k" : "x, k"}).
        </p>
        <div class="law">
          <div>F({unary ? "0" : "x, 0"}) = {law[1]}</div>
          <div>
            F({unary ? "k + 1" : "x, k + 1"}) = h({unary ? "k, z" : "x, k, z"})
            = {law[2]}
          </div>
        </div>
        <p>
          Первая строка задаёт базу. {law[1] === "x"
            ? "Она просто возвращает первый аргумент."
            : "Это постоянная функция."} Во второй строке {op === "sign"
            ? "шаг тоже постоянный."
            : "берём нужные входы при помощи проекций."}
          {#if op === "mul"}К предыдущему ответу прибавляем x. Сложение уже
            построено как ПРФ.
          {:else if op === "fact" || op === "pow"}Умножение и следование уже
            построены как ПРФ.
          {:else if op === "sub"}Предшественник d уже построен как ПРФ.
          {:else if op === "twice" || op === "add"}Применяем базисную функцию p {op ===
            "twice"
              ? "дважды"
              : "один раз"}.
          {/if}
          База и шаг принадлежат классу ПРФ. Примитивная рекурсия по {unary
            ? "единственному"
            : "второму"} аргументу сохраняет этот класс. Значит, F — ПРФ.
        </p>
      </details>
    {:else if law}
      <details>
        <summary>Как перейти от поиска к доказательству ЧРФ?</summary>
        <p>
          Записываем g({op === "root" ? "y" : "x, y"}) = {law[2]}. {op === "log"
            ? "Возведение в степень"
            : "Умножение"} — ПРФ. Последний вход y перебираем с нуля. Оператор минимизации
          μ возвращает первый y, при котором g({op === "root" ? "y" : "x, y"}) =
          t. Применение μ к ПРФ даёт ЧРФ.
        </p>
        <p>
          {op === "div"
            ? "При x > 0 ответ есть ровно тогда, когда t делится на x. При x = 0 и t = 0 подходит уже y = 0. Для x = 0 и t > 0 поиск не завершится."
            : op === "root"
              ? "Ответ есть только для полных квадратов. Например, между 2² и 3² нет другого квадрата, поэтому для 8 поиск не завершится."
              : "Здесь x ≥ 2. Решение есть только для точных степеней x, включая x⁰ = 1. В уроке разобрана дополнительная проверка основания."}
        </p>
      </details>
    {/if}
    <button onclick={() => learn(index)}>
      К уроку «{units[index].title}» <ArrowRight size={17} />
    </button>
  </article>
</div>

<style>
  .bench {
    display: grid;
    grid-template-columns: minmax(230px, 26%) minmax(0, 1fr);
    gap: 5%;
  }
  h3 {
    font: 700 0.88rem var(--sans);
    color: var(--ink);
    margin: 1rem 0 0.45rem;
  }
  h3:first-child {
    margin-top: 0;
  }
  aside button {
    display: block;
    width: 100%;
    padding: 0.38rem 0.8rem;
    color: var(--muted);
    font-size: 0.92rem;
    border-radius: 8px;
  }
  aside button[aria-pressed="true"] {
    color: var(--green);
    background: var(--tint);
  }
  article p {
    font: 1.16rem/1.5 var(--serif);
  }
  details {
    margin-bottom: 1.35rem;
  }
  summary {
    line-height: 1.55;
  }
  details p,
  .law {
    font: 1.1rem/1.6 var(--serif);
  }
  .law {
    color: var(--green);
    padding: 0.8rem 1rem;
    border-radius: 12px;
    background: var(--tint);
  }
  select {
    display: none;
  }
  @media (max-width: 850px) {
    h2 {
      display: none;
    }
    select {
      display: block;
      width: 100%;
      font-size: 1.07rem;
      font-weight: 700;
      color: var(--accent);
    }
    article > p {
      font-size: 1.08rem;
      margin: 0.75rem 0;
    }
    aside {
      display: none;
    }
    .bench {
      display: block;
    }
  }
</style>
