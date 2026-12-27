<script lang="ts">
  const bases = ["0", "1", "x"];
  const steps = ["p(z)", "p(k)", "p(p(z))", "z + x", "z · x", "d(z)", "x"];
  const targets = [
    {
      name: "x + y",
      base: "x",
      step: "p(z)",
      why: "К x прибавляем по единице y раз.",
    },
    {
      name: "2y",
      base: "0",
      step: "p(p(z))",
      why: "Стартуем с нуля и прибавляем два y раз. Первый вход x можно игнорировать.",
    },
    {
      name: "x · y",
      base: "0",
      step: "z + x",
      why: "После k шагов есть k слагаемых x. Ещё одно даёт произведение на k+1.",
    },
    {
      name: "x ∸ y",
      base: "x",
      step: "d(z)",
      why: "Предшественник d уменьшает результат на один и оставляет ноль на месте.",
    },
    {
      name: "xʸ (0⁰ = 1)",
      base: "1",
      step: "z · x",
      why: "К произведению k множителей добавляем ещё один множитель x.",
    },
    {
      name: "x · (y+1)",
      base: "x",
      step: "z + x",
      why: "При нуле уже есть одна копия x. Затем добавляем ещё y копий.",
    },
  ];
  let task = $state(0);
  let base = $state("");
  let step = $state("");
  let target = $derived(targets[task]);
  function compute(x: number, y: number) {
    let z = base === "x" ? x : Number(base);
    for (let k = 0; k < y; k++) {
      z = {
        "p(z)": z + 1,
        "p(k)": k + 1,
        "p(p(z))": z + 2,
        "z + x": z + x,
        "z · x": z * x,
        "d(z)": Math.max(0, z - 1),
        x,
      }[step]!;
    }
    return z;
  }
  function test() {
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++) {
        const expected = [
          x + y,
          2 * y,
          x * y,
          Math.max(x - y, 0),
          x ** y,
          x * (y + 1),
        ][task];
        const actual = compute(x, y);
        if (actual !== expected) return { x, y, actual, expected };
      }
  }
  let failure = $derived(base && step ? test() : undefined);
</script>

<details>
  <summary>Конструктор доказательства ПРФ</summary>
  <p>
    Выберите две строки для F(x,y). В шаге k — число уже сделанных повторов, z —
    предыдущий ответ. Здесь d уменьшает на один до нуля.
  </p>
  <div class="build">
    <label>
      F(x,y) =
      <select
        bind:value={task}
        onchange={() => {
          base = "";
          step = "";
        }}
      >
        {#each targets as t, i}<option value={i}>{t.name}</option>{/each}
      </select>
    </label>
    <label>
      F(x,0) =
      <select bind:value={base}>
        <option value="">База</option>
        {#each bases as b}<option>{b}</option>{/each}
      </select>
    </label>
    <label>
      h(x,k,z) =
      <select bind:value={step}>
        <option value="">Шаг</option>
        {#each steps as s}<option>{s}</option>{/each}
      </select>
    </label>
  </div>
  <div aria-live="polite">
    {#if base && step}
      {#if failure}
        <p class="wrong">
          При x = {failure.x} и y = {failure.y} получилось {failure.actual}, а
          нужно {failure.expected}.
          {failure.y === 0
            ? "До первого шага работает только база."
            : "База верна. Проверьте, как меняется прошлый ответ z."}
        </p>
      {:else if base === target.base && step === target.step}
        <p class="success">Построение верно. {target.why}</p>
        <p>
          F(x,0) = {base}. На следующем шаге F(x,k+1) = {step.replace(
            "z",
            "F(x,k)",
          )}. База — {base === "x" ? "проекция" : "константа"}. Шаг получен из
          уже построенных ПРФ и проекций суперпозицией. По примитивной рекурсии
          F — ПРФ.
        </p>
      {:else}
        <p>
          На малых входах различий нет. Для доказательства нужно ещё обосновать
          шаг при любом k.
        </p>
      {/if}
    {/if}
  </div>
</details>

<style>
  .build {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
  }
  label {
    display: grid;
    gap: 0.3rem;
    flex: 1;
  }
  select {
    min-width: 6.5rem;
    width: 100%;
    padding: 0.55rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--surface);
  }
  details {
    border-block: 1px solid var(--rule);
  }
</style>
