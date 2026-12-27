<script lang="ts">
  const rows = [
    { name: "4", run: (_x: number) => 4 },
    { name: "x + 6", run: (x: number) => x + 6 },
    { name: "x + 1", run: (x: number) => x + 1 },
    { name: "x + 7", run: (x: number) => x + 7 },
  ];
  let selected = $state(0);
  let cell = $derived(rows[selected].run(selected));
</script>

<div class="diagonal">
  <p>
    Пример первых четырёх строк. Выберите строку и сравните её с g на входе с
    тем же номером.
  </p>
  <div class="grid">
    <span>Строка</span>
    {#each rows as _, x}<span>x = {x}</span>{/each}
    {#each rows as row, i}
      <button onclick={() => (selected = i)} aria-pressed={selected === i}>
        f{"₀₁₂₃"[i]}(x) = {row.name}
      </button>
      {#each rows as _, x}
        <span class={{ mark: i === x, active: selected === i && i === x }}>
          {row.run(x)}
        </span>
      {/each}
    {/each}
    <b>g(x)</b>
    {#each rows as row, x}<b class={{ active: x === selected }}>
        {row.run(x) + 1}
      </b>{/each}
  </div>
  <p aria-live="polite">
    U({selected},{selected}) = {cell}. Поэтому g({selected}) = {cell} + 1 = {cell +
      1}. Строка {selected} уже не может совпасть с g на всех входах.
  </p>
</div>

<style>
  .diagonal {
    margin-block: 1.2rem;
  }
  .grid {
    display: grid;
    grid-template-columns: 1.85fr repeat(4, 1fr);
    gap: 4px;
    text-align: center;
    align-items: center;
    font-size: 0.95rem;
    font-variant-numeric: tabular-nums;
  }
  span,
  b,
  button {
    padding: 0.6rem 0.25rem;
    border-radius: 8px;
  }
  button {
    padding-left: 0.6rem;
  }
  button[aria-pressed="true"],
  .mark {
    background: var(--lavender);
    color: var(--accent);
  }
  b {
    color: var(--green);
  }
  .active {
    background: var(--green);
    color: var(--bg);
  }
  p {
    font-size: 0.92rem;
    color: var(--muted);
  }
  @media (max-width: 500px) {
    .grid {
      font-size: 0.8rem;
    }
    button {
      padding-left: 0.2rem;
    }
  }
</style>
