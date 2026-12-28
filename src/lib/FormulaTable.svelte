<script lang="ts">
  import { parseFormula, type Field } from "./formula";
  let { item, value }: { item: Field; value: string } = $props();
  let x = $state(2);
  let rows = $derived.by(() => {
    try {
      const rule = parseFormula(value, item.vars);
      const reference = parseFormula(item.sample, item.vars);
      return Array.from({ length: 5 }, (_, i) => {
        const e = { x, k: i, t: i, z: 0 };
        if (item.previous) e.z = item.previous(e);
        const out = rule(e);
        const result = item.image ? item.image(out, e) : out;
        const expected = item.image ? i : reference(e);
        return { i, z: e.z, out, result, expected };
      });
    } catch {
      return [];
    }
  });
</script>

{#if rows.length}
  <div class="sample">
    <div class="head">
      <strong>{item.image ? "Подстановка кандидата" : "Проверка шага"}</strong>
      {#if item.vars.includes("x")}<label>
          x = <select bind:value={x}>
            {#each [0, 1, 2, 3, 4, 5] as n}<option value={n}>{n}</option>{/each}
          </select>
        </label>{/if}
    </div>
    <div class="cells">
      <b>{item.image ? "Цель t" : "Счётчик k"}</b>{#each rows as row}<span>
          {row.i}
        </span>{/each}
      <b>{item.image ? "Ваш y" : "Старый z"}</b>{#each rows as row}<span>
          {item.image ? row.out : row.z}
        </span>{/each}
      <b>{item.image ? "Проба" : "Ваш шаг"}</b>{#each rows as row}<span
          class={{
            match: row.result === row.expected,
            miss: row.result !== row.expected,
          }}
        >
          {row.result}
        </span>{/each}
      {#if !item.image}<b>Ожидалось</b>{#each rows as row}<span>
            {row.expected}
          </span>{/each}{/if}
    </div>
    <small>
      {item.image
        ? "Число в последней строке должно совпасть с целью в первой."
        : "Каждый столбец проверяет переход от правильного предыдущего значения."}
    </small>
  </div>
{/if}

<style>
  .sample {
    background: var(--bg);
    border-radius: 12px;
    padding: 1rem;
    margin: 1rem 0;
    overflow: auto;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.92rem;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  select {
    background: var(--surface);
    padding: 0.25rem 0.4rem;
    border-radius: 6px;
    border: 1px solid var(--rule);
  }
  .cells {
    display: grid;
    grid-template-columns: max-content repeat(5, minmax(max-content, 1fr));
    gap: 0.3rem;
    margin: 0.75rem 0;
    align-items: center;
    font-size: 0.89rem;
    overflow: auto;
    font-variant-numeric: tabular-nums;
  }
  span {
    text-align: center;
    border-radius: 5px;
    overflow-wrap: normal;
    padding: 0.2rem;
  }
  .match {
    background: var(--tint);
    color: var(--green);
  }
  .miss {
    background: var(--soft);
    color: var(--red);
    font-weight: 750;
  }
  small,
  b {
    color: var(--muted);
  }
</style>
