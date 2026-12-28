<script lang="ts">
  let { index }: { index: number } = $props();
  let x = $state(2);
  const formulas = [
    {
      name: "2y",
      compute: (y: number) => 2 * y,
      why: "Удвоение — сложение y с самим собой.",
    },
    {
      name: "3y",
      compute: (y: number) => 3 * y,
      why: "Складываем три копии y.",
    },
    {
      name: "y²",
      compute: (y: number) => y * y,
      why: "В оба места умножения подставляем y.",
    },
    {
      name: "y + 1",
      compute: (y: number) => y + 1,
      why: "Следование — базисная функция.",
    },
    {
      name: "y ∸ 1",
      compute: (y: number) => Math.max(y - 1, 0),
      why: "Предшественник строится рекурсией с базой 0 и шагом h(k,z) = k.",
    },
    {
      name: "x · y",
      compute: (y: number) => x * y,
      why: "Умножение построено рекурсией.",
    },
    {
      name: "y ∸ x",
      compute: (y: number) => Math.max(0, y - x),
      why: "Переставляем входы усечённого вычитания.",
    },
    {
      name: "0 при y = 0, ↑ при y = 1, иначе y ∸ 1",
      compute: (y: number) => (y === 1 ? undefined : Math.max(0, y - 1)),
      why: "Проба — данная в задаче ЧРФ.",
    },
  ];
  const tasks = [
    {
      goal: "Точная половина t",
      formula: 0,
      domain: "Только чётные",
      reason: "При нечётном t удвоенное число никогда не совпадёт с целью.",
    },
    {
      goal: "Точная треть t",
      formula: 1,
      domain: "Кратные трём",
      reason:
        "Уравнение 3y = t имеет натуральное решение ровно при делимости на 3.",
    },
    {
      goal: "Точный корень t",
      formula: 2,
      domain: "Только квадраты",
      reason: "Натуральное решение y² = t существует ровно для квадратов.",
    },
    {
      goal: "t − 1 с пропуском при t = 0",
      formula: 3,
      domain: "Все положительные",
      reason:
        "Первое значение равно 1. Для любой положительной цели подходит y = t − 1.",
    },
    {
      goal: "0 в нуле, иначе t + 1",
      formula: 4,
      domain: "Все натуральные",
      reason:
        "Цель 0 достигнута при y = 0. Для положительной цели первым подходит y = t + 1.",
    },
    {
      goal: "Точное частное t на x по правилу поиска",
      formula: 5,
      domain: "t кратно x при x > 0, при x = 0 только t = 0",
      reason:
        "Нужен первый y с произведением xy = t. При (0,0) сразу подходит 0.",
    },
    {
      goal: "0 при t = 0, иначе t + x",
      formula: 6,
      domain: "Все натуральные",
      reason:
        "Для любых x и t подходит y = x + t. При t = 0 первым подходит 0, при t > 0 решение единственно.",
    },
    {
      goal: "Проба с зависанием на y = 1. Нужен 0 при t = 0 и ↑ иначе",
      formula: 7,
      domain: "Только ноль",
      reason:
        "Нулевая проба успешна лишь для цели 0. На другой цели поиск зависнет ещё до пробы 2.",
    },
  ];
  let task = $state(0);
  let selected = $state(-1);
  let domain = $state("");
  let goal = $derived(tasks[task]);
  let formula = $derived(formulas[selected]);
  const inputs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  // With x <= 6, all increasing probes exceed 9 by y=16. Handle constant and partial probes separately.
  function answers(i: number) {
    return inputs.map((t) => {
      for (let y = 0; y <= 16; y++) {
        const value = formulas[i].compute(y);
        if (value === undefined) return "↑";
        if (value === t) return y;
      }
      return "↑";
    });
  }
  const available = (i: number) => (i !== 6 && i !== 4) || index >= 28;
  let parameter = $derived([5, 6].includes(task));
  let wanted = $derived(answers(goal.formula));
  let found = $derived(formula ? answers(selected) : []);
  let mismatch = $derived(wanted.findIndex((a, i) => a !== found[i]));
</script>

<details>
  <summary>Конструктор доказательства ЧРФ</summary>
  <p>
    Пусть y — искомый ответ. В задачах с x область укажите для всех x, значение
    в списке меняет только таблицу. Выберите, что сравнивать с t при каждой
    пробе. Затем укажите все входы, на которых поиск завершится.
  </p>
  <div class="build">
    <label>
      Задача
      <select
        bind:value={task}
        onchange={() => {
          selected = -1;
          domain = "";
        }}
      >
        {#each tasks as item, i}{#if available(i)}<option value={i}>
              {item.goal}
            </option>{/if}{/each}
      </select>
    </label>
    <label>
      g({parameter ? "x,y" : "y"}) = …
      <select bind:value={selected} onchange={() => (domain = "")}>
        <option value={-1}>Формула</option>
        {#each formulas as f, i}{#if available(i) && ([5, 6].includes(i) === parameter || (parameter && i < 5))}<option
              value={i}
            >
              {f.name}
            </option>{/if}{/each}
      </select>
    </label>
    <label>
      Область определения
      <select bind:value={domain} disabled={!formula}>
        <option value="">Выбрать</option>
        {#each [...new Set(tasks.map((t) => t.domain))].sort() as label}<option>
            {label}
          </option>{/each}
      </select>
    </label>
  </div>
  {#if parameter}<label>
      x для примера<select bind:value={x}>
        {#each [0, 1, 2, 3, 4, 5, 6] as n}<option value={n}>{n}</option>{/each}
      </select>
    </label>{/if}
  <div aria-live="polite">
    {#if formula}
      <p>Перебираем y от нуля до первого совпадения {formula.name} = t.</p>
      <div class="values">
        <b>Цель t</b>{#each inputs as t}<span>{t}</span>{/each}
        <b>Нужно</b>{#each wanted as v}<span>{v}</span>{/each}
        <b>Нашли y</b>{#each found as v, i}<span
            class={{ wrong: v !== wanted[i] }}
          >
            {v}
          </span>{/each}
      </div>
      {#if mismatch >= 0}
        <p class="wrong">
          Проверьте t = {mismatch}. По условию нужно {wanted[mismatch]}, ваша
          формула даёт {found[mismatch]}. Измените g.
        </p>
      {:else if goal.formula !== selected}
        <p class="wrong">
          При выбранном x строки совпали. Проверьте другой параметр, например x
          = {goal.formula === 6 ? 2 : 0}. Нужна формула для всех x.
        </p>
      {:else if domain && domain !== goal.domain}
        <p class="wrong">
          Формула подходит. Сравните столбцы с числом и с ↑. Не забудьте
          проверить ноль.
        </p>
      {:else if domain}
        <p class="success">
          Верно. {formula.why}
          {selected === 7 ? "" : "Значит, g — ПРФ."} По минимизации {parameter
            ? "F(x,t) = μ₂(g)(x,t)"
            : "F(t) = μ₁(g)(t)"} — ЧРФ.
        </p>
        <p>
          {goal.reason}
          {selected === 7 ? "" : "Все пробы определены."}
          {goal.formula === 4 || goal.formula === 6
            ? "Поэтому F является ОРФ."
            : "Есть входы без ответа, поэтому F не является ОРФ."}
        </p>
      {:else}
        <p>
          На примерах совпало. Теперь укажите область определения для всех t.
        </p>
      {/if}
    {/if}
  </div>
</details>

<style>
  details {
    border-block: 1px solid var(--rule);
  }
  .build {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
  }
  label {
    display: grid;
    gap: 0.3rem;
    flex: auto;
    min-width: 0;
  }
  select {
    width: 100%;
    padding: 0.55rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--surface);
  }
  .values {
    display: grid;
    overflow-x: auto;
    grid-template-columns: max-content repeat(10, minmax(1.25em, 1fr));
    gap: 0.55rem 0;
    align-items: center;
    text-align: center;
    font-variant-numeric: tabular-nums;
    background: var(--tint);
    padding: 0.75rem;
    border-radius: 9px;
  }
  .values b {
    text-align: left;
    color: var(--green);
    font-size: 0.85em;
  }
  @media (max-width: 500px) {
    .values {
      font-size: 0.89rem;
      padding: 0.7rem 0.4rem;
    }
  }
</style>
