<script lang="ts">
  let { id }: { id: string } = $props();
  let x = $state(2),
    y = $state(3),
    t = $state(0),
    d = $state(1),
    selected = $state(0);
  let gap = $derived(Math.abs(x - y - 1));
  let a = $derived(Number(x === 2)),
    b = $derived(Number(y === 3));
  let candidate = $derived(t + d);
</script>

{#snippet pick(
  label: string,
  value: number,
  set: (n: number) => void,
  ns = [0, 1, 2, 3],
)}
  <div class="pick" role="group" aria-label={label}>
    <b>{label}</b>
    {#each ns as n}<button aria-pressed={value === n} onclick={() => set(n)}>
        {n}
      </button>{/each}
  </div>
{/snippet}
{#snippet line(name: string, value: string)}
  <div class="line"><small>{name}</small><strong>{value}</strong></div>
{/snippet}
{#if id === "first-proof"}
  <div class="bridge">
    <h3>Два вопроса к доказательству</h3>
    <p>
      Можно ли так строить? Назовите известные функции и разрешённую операцию.
    </p>
    <p>
      Получилось ли то, что просили? Проверьте равенство для произвольных
      входов. Например, x + 1 тоже ПРФ, но при (2,7) даст 3 вместо 8.
    </p>
  </div>
{:else if id === "notation"}
  <div class="bridge">
    <h3>Откуда берётся постоянная двойка?</h3>
    {@render pick("Число входов", x, (n) => (x = n))}
    {@render line("Ноль", "S₀" + "⁰¹²³"[x] + "(O)")}
    {@render line(
      "Два вызова p",
      "C(" + ["x", "y", "z"].slice(0, x).join(", ") + ") = p(p(O())) = 2",
    )}
    <p>
      Верхний индекс задаёт число мест всей конструкции. Снизу 0, потому что O
      не ждёт ни одного числа. Значения входов можно игнорировать.
    </p>
  </div>
{:else if id === "memory"}
  <div class="bridge">
    <h3>Две разные роли</h3>
    {@render line("k · сделано шагов", "0 → 1")}
    {@render line("z · накоплено", "8 → 9")}
    <p>
      Здесь k считает действия, а z хранит число на столе. После следующего шага
      k станет 2, а z станет 10.
    </p>
  </div>
{:else if id === "product"}
  <div class="bridge">
    <h3>Два места у сложения</h3>
    {@render pick("Вход y", y, (n) => (y = n))}
    {@render line("Две копии", "s(y,y) = " + y + " + " + y + " = " + (y + y))}
    <p>
      Обозначим сложение через s. Чтобы удвоить один вход, передаём его в оба
      места. Формально это S₂¹(s,e₁¹,e₁¹). Сверху 1 вход, снизу 2 места у s.
    </p>
  </div>
{:else if id === "branch" || id === "exclusive"}
  <div class="bridge">
    <h3>{id === "branch" ? "Сначала один выбор" : "Ровно одно совпадение"}</h3>
    {@render pick("x", x, (n) => (x = n))}
    {@render line("A = E(x,2)", "A = " + a)}
    {#if id === "branch"}
      {@render line("Если x = 2, взять 7", "7 · A = " + 7 * a)}
      {@render line("Иначе взять 4", "4 · (1 ∸ A) = " + 4 * (1 - a))}
      {@render line(
        "Вместе",
        7 * a + " + " + 4 * (1 - a) + " = " + (7 * a + 4 * (1 - a)),
      )}
      <p>
        Меняйте x. Ровно один множитель равен единице. Теперь заменим 7 на x, а
        4 на результат второго выбора.
      </p>
    {/if}
    {@render pick("y", y, (n) => (y = n))}
    {@render line("B = E(y,3)", "B = " + b)}
    {#if id === "branch"}
      {@render line("Если не подошёл x", "B·y + (1 ∸ B)·z = " + (b ? y : "z"))}
      {@render line(
        "Сначала проверяем x",
        "При z = 7 ответ " + (a ? x : b ? y : 7),
      )}
    {:else}
      {@render line("Сумма проверок", "A + B = " + (a + b))}
      {@render line(
        "Ищем цель 1",
        a + b === 1
          ? "Проба 0 подходит. Ответ " + (a * x + b * y)
          : "Все пробы равны " + (a + b) + ". Итог ↑",
      )}
    {/if}
  </div>
{:else if id === "search"}
  <div class="bridge">
    <h3>От задачи к пробе</h3>
    <p>
      Как проверить, что y — ровно половина t? Удвоить y и сравнить с t. Так из
      условия возникает левая часть 2y. Попробуйте нечётную цель. Если схема
      показывает ↑, это вывод о бесконечном поиске. Сам поиск никогда не выдаёт
      символ ↑.
    </p>
  </div>
{:else if id === "classes" || id === "total"}
  <div class="bridge">
    {#if id === "classes"}
      <h3>Три способа рассуждать</h3>
      <div class="pick">
        {#each ["Готовая ПРФ", "Есть поиск", "Нет ответа"] as title, i}<button
            aria-pressed={selected === i}
            onclick={() => (selected = i)}
          >
            {title}
          </button>{/each}
      </div>
      <p>
        {[
          "Базис всегда даёт число. Подстановка тотальных функций сохраняет это свойство. У рекурсии конечное число завершающихся шагов. Значит, любая ПРФ уже ОРФ.",
          "Сначала обоснуйте ЧРФ. Для произвольного входа найдите пробу с нужным значением. Докажите, что она и все предыдущие пробы завершаются. Тогда функция тотальна.",
          "Достаточно одного входа, где цель недостижима или перебор застревает. Это опровергает ОРФ. Сам знак μ ничего не решает.",
        ][selected]}
      </p>
    {:else}
      <h3>Первое совпадение и гарантия</h3>
      {@render pick("Цель t", t, (n) => (t = n))}
      {@render pick("Вычитаем", d, (n) => (d = n), [1, 2, 3])}
      <div class="table" style={"--cols:" + (candidate + 1)}>
        <b>y</b>{#each Array(candidate + 1) as _, i}<span>{i}</span>{/each}
        <b>y ∸ {d}</b>{#each Array(candidate + 1) as _, i}<span
            class={{
              first: i === (t === 0 ? 0 : candidate),
              last: i === candidate,
            }}
          >
            {Math.max(0, i - d)}
          </span>{/each}
      </div>
      <p>
        При y = {candidate} цель уже точно достигнута. Первое совпадение при y = {t ===
        0
          ? 0
          : candidate}. {t === 0
          ? "Дальнейшие пробы показаны для сравнения. Сам поиск уже завершился."
          : "Попробуйте цель 0."}
      </p>
    {/if}
  </div>
{:else if id === "log"}
  <div class="bridge">
    <h3>Почему нужен ещё один поиск?</h3>
    <p>
      При x = 1 и цели 1 показатель 0 подходит. По условию основание 1 нужно
      исключить. Разберём добавку отдельно.
    </p>
    {@render pick("Основание x", x, (n) => (x = n), [0, 1, 2, 3, 4])}
    {@render line("Сдвиг", "v = " + x + " ∸ 1 = " + Math.max(0, x - 1))}
    {@render line(
      "Найти y + 1 = v",
      x < 2 ? "μ₁(p)(0) ↑" : "μ₁(p)(" + (x - 1) + ") = " + (x - 2),
    )}
    {@render line(
      "Добавка к результату",
      x < 2 ? "0 ∸ ↑ даёт ↑" : "0 ∸ " + (x - 2) + " = 0",
    )}
    <p>
      {x < 2
        ? "Второй аргумент не вычислен. Даже для вычитания из нуля нужны оба аргумента, поэтому вся сумма не определена."
        : "Добавляется ноль. Результат основного поиска остаётся без изменений."}
      Ниже основной поиск выполняется отдельно, только для допустимых оснований.
    </p>
  </div>
{:else if id === "condition"}
  <div class="bridge">
    <h3>Зачем перебирать лишний аргумент?</h3>
    {@render pick("x", x, (n) => (x = n), [1, 2, 3, 4])}
    {@render pick("y", y, (n) => (y = n))}

    {@render line("Расстояние", "|" + x + " − " + (y + 1) + "| = " + gap)}
    {@render line("u = 0, 1, 2, …", [gap, gap, gap].join(", ") + ", …")}
    <p>
      {gap === 0
        ? "Первая проба уже равна цели 0. Поиск вернёт u = 0."
        : "Ни одна проба не даст 0. Поиск продолжится вечно."} Вход u даёт место для
      поиска, даже когда его значение не влияет на пробу.
    </p>
  </div>
{:else if id === "diagonal"}
  <div class="bridge">
    <h3>Какой список сейчас рассматриваем?</h3>
    <div class="pick">
      {#each ["18 · ПРФ", "19 · ОРФ"] as title, i}<button
          aria-pressed={selected === i}
          onclick={() => (selected = i)}
        >
          {title}
        </button>{/each}
    </div>
    {@render line(
      "Новая функция",
      selected ? "d(x) = V(x,x) + 1" : "g(x) = U(x,x) + 1",
    )}
    <p>
      {selected
        ? "Допустим, существует эффективный список всех и только ОРФ. V запускает именно этот список. Тогда d — ОРФ и обязана иметь номер, но отличается от каждой строки на её номере. Противоречие."
        : "У списка ПРФ есть тотальный вычислитель U. Новая g — ОРФ. От каждой строки ПРФ она отличается на её номере. Так найдена ОРФ вне ПРФ."}
    </p>
  </div>
{/if}

<style>
  .bridge {
    border: 1px solid var(--rule);
    background: var(--surface);
    border-radius: 14px;
    padding: 1.15rem;
    margin: 1rem 0;
    overflow-wrap: anywhere;
  }
  h3 {
    font-size: 1.1rem;
    margin: 0 0 0.65rem;
  }
  p {
    margin: 0.65rem 0 0;
  }
  .pick,
  .line {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
    margin: 0.65rem 0;
  }
  .pick b,
  small {
    font-size: 0.87rem;
    font-weight: 600;
    color: var(--muted);
  }
  .pick button {
    background: var(--soft);
    border: 1px solid var(--rule);
    padding: 0.38rem 0.65rem;
    text-align: center;
    border-radius: 8px;
    min-width: 2.35rem;
  }
  .pick button[aria-pressed="true"] {
    color: var(--onaccent);
    background: var(--accent);
  }
  .line {
    justify-content: space-between;
    border-top: 1px solid var(--rule);
    padding-top: 0.55rem;
  }
  strong {
    font: 400 1.18rem var(--serif);
    color: var(--green);
  }
  .table {
    display: grid;
    grid-template-columns: auto repeat(var(--cols), 1fr);
    text-align: center;
    gap: 0.4rem;
    font-variant-numeric: tabular-nums;
    padding: 0.6rem 0;
  }
  .table b {
    text-align: left;
  }
  .first {
    background: var(--tint);
    color: var(--green);
    font-weight: bold;
    border-radius: 6px;
  }
  .last {
    border-bottom: 2px solid var(--accent);
  }
</style>
