<script lang="ts">
  import { ArrowUpRight } from "lucide-svelte";
  let { open }: { open: (view: string) => void } = $props();
</script>

<div class="studios">
  <button onclick={() => open("lab")}>
    <svg viewBox="0 0 146 94" aria-hidden="true">
      <path d="M22 18 C52 18 42 46 72 46 M22 76 C52 76 42 46 72 46 H132" />
      <circle cx="19" cy="18" r="13" /><circle cx="19" cy="76" r="13" />
      <rect x="51" y="27" width="38" height="38" rx="11" />
      <circle class="solid" cx="126" cy="46" r="16" />
      <text x="19" y="23">3</text><text x="19" y="81">4</text><text
        x="70"
        y="52"
      >
        +
      </text><text class="inverse" x="126" y="51">7</text>
    </svg>
    <span>
      <b>Схемы вычислений</b>Проследите путь числа от входа до ответа.
    </span><ArrowUpRight size={18} />
  </button>
  <button onclick={() => open("tableau")}>
    <svg viewBox="0 0 146 94" aria-hidden="true">
      <path d="M73 28 V45 H30 V67 M73 45 H116 V67" />
      <rect x="35" y="3" width="76" height="28" rx="9" />
      <rect x="5" y="62" width="50" height="28" rx="9" />
      <rect x="91" y="62" width="50" height="28" rx="9" />
      <text x="73" y="22">A ∨ B</text><text x="30" y="81">A</text><text
        x="116"
        y="81"
      >
        B
      </text>
    </svg>
    <span>
      <b>Аналитические таблицы</b>Раскройте формулу и найдите противоречия.
    </span><ArrowUpRight size={18} />
  </button>
</div>

<style>
  .studios {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.15rem;
    margin: 1.2rem 0 2.3rem;
  }
  button {
    --tone: var(--accent);
    display: grid;
    grid-template-columns: 25% 1fr auto;
    align-items: center;
    gap: 1.25rem;
    border: 1px solid var(--rule);
    border-radius: 16px;
    background: var(--surface);
    padding: 1.2rem;
    color: var(--tone);
  }
  button + button {
    --tone: var(--hot);
  }
  button:hover:enabled {
    border-color: var(--tone);
    color: var(--tone);
  }
  span {
    display: grid;
    gap: 0.45rem;
    color: var(--muted);
    font-size: 0.89rem;
    font-weight: 520;
  }
  b {
    font: 400 1.42rem/1.2 var(--serif);
    letter-spacing: -0.02em;
    color: var(--ink);
  }
  svg {
    display: block;
    width: 100%;
    stroke: var(--tone);
    stroke-width: 1.6;
    fill: var(--bg);
  }
  path {
    fill: none;
    stroke-dasharray: 4 3;
  }
  button:hover path {
    animation: stream 1.7s linear infinite;
  }
  @keyframes stream {
    to {
      stroke-dashoffset: -42;
    }
  }
  .solid,
  text {
    fill: var(--tone);
  }
  text {
    stroke: none;
    text-anchor: middle;
    font: 700 15px var(--serif);
  }
  .inverse {
    fill: var(--bg);
  }
  @media (prefers-reduced-motion: reduce) {
    button:hover path {
      animation: none;
    }
  }
  @media (max-width: 850px) {
    .studios {
      grid-template-columns: 1fr;
      gap: 0.8rem;
    }
    button {
      grid-template-columns: min(25%, 110px) 1fr auto;
      padding: 0.9rem;
      gap: 0.85rem;
    }
    b {
      font-size: 1.25rem;
    }
  }
  @media (max-width: 420px) {
    button {
      grid-template-columns: 23% 1fr auto;
      gap: 0.65rem;
    }
    b {
      font-size: 1.13rem;
    }
    span {
      font-size: 0.84rem;
    }
  }
</style>
