// A deliberately small language for total expressions over natural numbers.
// No JavaScript, implicit partial operations or unbounded iteration.
type Env = Record<string, number>;
type Expr = (env: Env) => number;
export interface Field {
  label: string;
  vars: string;
  sample: string;
  // Evaluate a proposed witness through the function being inverted.
  image?: (candidate: number, env: Env) => number;
  // For a recurrence, only the previous values reachable from the base matter.
  previous?: (env: Env) => number;
  // V is a partial zero: outside the domain the expression must evaluate V.
  guard?: (env: Env) => boolean;
}
const ops: Record<string, [number, (...xs: number[]) => number]> = {
  O: [0, () => 0],
  p: [1, (x) => x + 1],
  d: [1, (x) => Math.max(0, x - 1)],
  sg: [1, (x) => Number(x > 0)],
  Z: [1, (x) => Number(x === 0)],
  E: [2, (x, y) => Number(x === y)],
  D: [2, (x, y) => Math.max(0, x - y)],
  M: [2, (x, y) => x * y],
  s: [2, (x, y) => x + y],
};
function natural(n: number) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw Error("Слишком большое число. Упростите запись.");
  return n;
}
export function parseFormula(input: string, vars: string, basic = false): Expr {
  if (!input.trim() || input.length > 96)
    throw Error("Нужна правая часть длиной от 1 до 96 знаков.");
  const source = input
    .trim()
    .replace(/[×·⋅]/g, "*")
    .replace(/¹/g, "^1")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/[₀-₉]/g, (s) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(s)))
    .replace(/е/g, "e")
    .replace(/х/g, "x")
    .replace(/у/g, "y");
  const tokens = source.match(/\d+|sg|e_?\d+\^\d+|[^\s]/gu) ?? [];
  let i = 0;
  function need(t: string) {
    if (tokens[i++] !== t)
      throw Error("Ожидается «" + t + "». Проверьте скобки и запятые.");
  }
  function atom(): Expr {
    const t = tokens[i++];
    if (!t) throw Error("Закончите выражение.");
    if (t === "(") {
      const a = sum();
      need(")");
      return a;
    }
    if (vars.includes(t)) return (e) => e[t];
    if (/^\d+$/.test(t)) {
      if (basic)
        throw Error("Здесь используйте только входы, O() и следование p.");
      const n = natural(Number(t));
      return () => n;
    }
    const projection = /^e_?(\d+)\^(\d+)$/.exec(t);
    if (projection) {
      const index = Number(projection[1]),
        arity = Number(projection[2]);
      if (index < 1 || index > arity || arity !== vars.length)
        throw Error("Проверьте номер места и число входов проекции.");
      if (tokens[i] !== "(") return (e) => e[vars[index - 1]];
    }
    if (!projection && !Object.hasOwn(ops, t))
      throw Error(
        t === "-" || t === "−"
          ? "Для вычитания до нуля используйте ∸ или D(x,y)."
          : "Недоступный символ «" +
              t +
              "». " +
              (vars
                ? "Входы здесь — " + vars.split("").join(", ") + "."
                : "Здесь нет входов."),
      );
    if (basic && !projection && t !== "p" && t !== "O")
      throw Error("Пока разрешены только проекции, O() и p.");
    const [count, fn] = projection
      ? ([
          vars.length,
          (...xs: number[]) => xs[Number(projection[1]) - 1],
        ] as const)
      : ops[t];
    need("(");
    const args: Expr[] = [];
    for (let n = 0; n < count; n++) {
      if (n) need(",");
      args.push(sum());
    }
    need(")");
    return (e) => natural(fn(...args.map((a) => a(e))));
  }
  function product(): Expr {
    let a = atom();
    while (
      tokens[i] === "*" ||
      tokens[i] === "^" ||
      (/^\d+$/.test(tokens[i - 1]) && vars.includes(tokens[i] ?? "!"))
    ) {
      if (basic) throw Error("Попробуйте несколько вложенных вызовов p.");
      const prev = a;
      if (tokens[i] === "^") {
        i++;
        const power = Number(tokens[i++]);
        if (!Number.isInteger(power) || power > 6)
          throw Error("Показатель здесь — число от 0 до 6.");
        a = (e) => natural(prev(e) ** power);
      } else {
        if (tokens[i] === "*") i++;
        const b = atom();
        a = (e) => natural(prev(e) * b(e));
      }
    }
    return a;
  }
  function sum(): Expr {
    let a = product();
    while (tokens[i] === "+" || tokens[i] === "∸") {
      if (basic) throw Error("Запишите прибавление единицы через p.");
      const plus = tokens[i++] === "+",
        prev = a,
        b = product();
      a = (e) => natural(plus ? prev(e) + b(e) : Math.max(0, prev(e) - b(e)));
    }
    return a;
  }
  const result = sum();
  if (i !== tokens.length)
    throw Error(
      "Проверьте знак «" +
        tokens[i] +
        "». Пишите только правую часть. Умножение обозначайте *, усечённое вычитание — ∸.",
    );
  return result;
}
export function compareFormula(field: Field, input: string, basic = false) {
  try {
    const actual = parseFormula(input, field.vars, basic);
    const expected = parseFormula(field.sample, field.vars, basic);
    const env: Env = {};
    function check(i: number): string {
      if (i === field.vars.length) {
        if (field.previous) env.z = field.previous(env);
        if (field.guard && !field.guard(env)) {
          let usesGuard = false;
          actual({
            ...env,
            get V() {
              usesGuard = true;
              return 0;
            },
          });
          return usesGuard
            ? ""
            : "При x = " +
                env.x +
                " и y = " +
                env.y +
                " нужен пропуск. Без вычисления V формула всё равно вернёт число.";
        }
        const got = actual(env),
          want = expected(env);
        const measured = field.image ? field.image(got, env) : got;
        const target = field.image ? env.t : want;
        if (measured === target) return "";
        const point = Object.entries(env)
          .map(([v, n]) => v + " = " + n)
          .join(", ");
        return (
          (point ? "При " + point + " " : "") +
          (field.image
            ? "кандидат " + got + " даёт " + measured + " вместо цели " + target
            : "получается " + got + ", требуется " + target) +
          "."
        );
      }
      const key = field.vars[i];
      if (key === "V" && field.guard) {
        env.V = 0;
        return check(i + 1);
      }
      if (key === "z" && field.previous) return check(i + 1);
      for (const n of key === "A"
        ? [0, 1]
        : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12]) {
        env[key] = n;
        const error = check(i + 1);
        if (error) return error;
      }
      return "";
    }
    return check(0);
  } catch (e) {
    return e instanceof Error ? e.message : "Не удалось разобрать выражение.";
  }
}
