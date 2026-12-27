<script lang="ts">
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
  ];
  let task = $state(0);
  let selected = $state(-1);
  let domain = $state("");
  let goal = $derived(tasks[task]);
  let formula = $derived(formulas[selected]);
  const inputs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  // Every candidate here grows past 9 by y=11 and never decreases.
  function answers(i: number) {
    return inputs.map((t) => {
      const probe = Array.from({ length: 12 }, (_, y) => y).find(
        (y) => formulas[i].compute(y) === t,
      );
      return probe ?? "↑";
    });
  }
  let wanted = $derived(answers(goal.formula));
  let found = $derived(formula ? answers(selected) : []);
  let mismatch = $derived(wanted.findIndex((a, i) => a !== found[i]));
</script>

<details>
  <summary>Конструктор доказательства ЧРФ</summary>
  <p>
    Пусть y — искомый ответ. Выберите, что сравнивать с t при каждой пробе.
    Затем укажите все входы, на которых поиск завершится.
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
        {#each tasks as item, i}<option value={i}>{item.goal}</option>{/each}
      </select>
    </label>
    <label>
      g(y) = …
      <select bind:value={selected} onchange={() => (domain = "")}>
        <option value={-1}>Формула</option>
        {#each formulas as f, i}<option value={i}>{f.name}</option>{/each}
      </select>
    </label>
    <label>
      Область определения
      <select bind:value={domain} disabled={!formula}>
        <option value="">Выбрать</option>
        {#each tasks.map((t) => t.domain).sort() as label}<option>
            {label}
          </option>{/each}
      </select>
    </label>
  </div>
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
      {:else if domain && domain !== goal.domain}
        <p class="wrong">
          Формула подходит. Сравните столбцы с числом и с ↑. Не забудьте
          проверить ноль.
        </p>
      {:else if domain}
        <p class="success">
          Верно. {formula.why} Значит, g — ПРФ. По минимизации f(t) = μ₁(g)(t) — ЧРФ.
        </p>
        <p>
          {goal.reason} Все пробы определены. {goal.formula === 4
            ? "Поэтому f является ОРФ."
            : "Есть входы без ответа, поэтому f не является ОРФ."}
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
    grid-template-columns: max-content repeat(10, 1fr);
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
