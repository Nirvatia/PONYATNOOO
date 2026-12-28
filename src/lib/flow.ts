import type { Operation, trace } from "./functions";

export const simple = {
  input: "Следование",
  zero: "Из нуля в единицу",
  inputs: "Второй вход",
  projection: "Проекция",
  chain: "Два вызова p",
  composition: "Суперпозиция",
  stuck: "Зависшая проба",
};
export type Basic = keyof typeof simple;
export type Demo = Operation | Basic;
export const illustrated: Partial<Record<string, Demo>> = {
  input: "input",
  zero: "zero",
  inputs: "inputs",
  projection: "projection",
  chain: "chain",
  "first-proof": "composition",
  notation: "composition",
  repeat: "add",
  base: "add",
  memory: "add",
  step: "add",
  recipe: "twice",
  pred: "pred",
  factorial: "fact",
  sign: "sign",
  search: "div",
  mu: "div",
  stuck: "stuck",
};

export type Port = [label: string, value: number | string, selected: boolean];
export interface Frame {
  ports: Port[];
  block: string;
  output: string;
  title: string;
  note: string;
  // 'take' sends selected inputs in, 'apply' sends the result out.
  phase: "start" | "take" | "apply" | "update" | "stop";
  feedback?: number;
  history?: string;
}

export function basics(op: Basic, x: number, slot: number): Frame[] {
  if (op === "stuck")
    return [
      {
        ports: [
          ["y", 0, true],
          ["цель", 5, false],
        ],
        block: "g(0)",
        output: "2",
        title: "Первая проба",
        note: "Получили 2. До цели 5 ещё не дошли, проверим следующий вход.",
        phase: "apply",
      },
      {
        ports: [
          ["y", 1, true],
          ["цель", 5, false],
        ],
        block: "g(1)",
        output: "…",
        title: "Вторая проба",
        note: "Начали вычислять g(1). Пока оно не вернуло число, переходить к 2 нельзя.",
        phase: "take",
      },
      {
        ports: [
          ["y", 1, true],
          ["цель", 5, false],
        ],
        block: "g(1) ↑",
        output: "↑",
        title: "Поиск завис",
        note: "По условию g(1) не определена. Хотя g(2) = 5, до этой пробы поиск никогда не дойдёт.",
        phase: "stop",
        history: "g(0) = 2,  g(1) ↑",
      },
    ];
  const frames: Frame[] = [];
  function pass(
    ports: Port[],
    block: string,
    value: number,
    title: string,
    note: string,
    work: string,
  ) {
    frames.push(
      { ports, block, output: "?", title, note, phase: "take" },
      {
        ports,
        block: work,
        output: String(value),
        title: "Получили " + value,
        note: work + " = " + value + ".",
        phase: "apply",
        history: work + " = " + value,
      },
    );
  }
  if (op === "input" || op === "chain") {
    pass(
      [["x", x, true]],
      "p(x)",
      x + 1,
      "Прибавляем один",
      "Вместо x подставляем " + x + ".",
      x + " + 1",
    );
    if (op === "input") return frames;
  } else if (op === "zero") {
    frames.push({
      ports: [],
      block: "O()",
      output: "0",
      title: "Начинаем без входов",
      note: "Пустые скобки означают, что O ничего не получает. Ответ всегда равен нулю.",
      phase: "apply",
      history: "O() = 0",
    });
  } else {
    const values = op === "projection" ? [4, 9, 6] : [2, x];
    const i = op === "projection" ? slot : 1;
    const block =
      op === "inputs"
        ? "f"
        : op === "projection"
          ? ["e₁³", "e₂³", "e₃³"][i]
          : "e₂²";
    pass(
      values.map((v, j) => [["x", "y", "z"][j], v, i === j]),
      block,
      values[i],
      "Выбор входа",
      "Из " +
        (values.length === 3 ? "трёх" : "двух") +
        " входов берём " +
        ["первый", "второй", "третий"][i] +
        ". Остальные значения не нужны.",
      block + " → " + ["x", "y", "z"][i],
    );
    if (op !== "composition") return frames;
  }
  const prev = Number(frames.at(-1)!.output);
  pass(
    [["ответ", prev, true]],
    "p",
    prev + 1,
    "Подстановка",
    "Передаём " + prev + " в следующую функцию p. Она прибавляет единицу.",
    prev + " + 1",
  );
  return frames;
}

type Run = ReturnType<typeof trace>;
const unary = new Set(["fact", "pred", "sign"]);
export function oneInput(op: Demo) {
  return unary.has(op);
}
export function recurrence(
  op: Operation,
  x: number,
  run: Run,
  plain = false,
): Frame[] {
  const count = run.rows.length - 1;
  const frames: Frame[] = [];
  const one = oneInput(op);
  const usesX = ["mul", "pow"].includes(op);
  const usesK = ["fact", "pred"].includes(op);
  const usesZ = !["pred", "sign"].includes(op);
  function ports(k: number, z: number, select: boolean): Port[] {
    const pair: Port[] = [
      [plain ? "шаги" : "k", k, select && usesK],
      [plain ? "число" : "z", z, select && usesZ],
    ];
    if (!one) pair.unshift(["x", x, select && usesX]);
    return pair;
  }
  const start = run.rows[0].value;
  const base = plain ? "Старт" : one ? "F(0)" : "F(" + x + ", 0)";
  const copyX = ["add", "sub", "twice"].includes(op);
  const initial = ports(0, start, false);
  if (copyX) initial[0][2] = true;
  const origin = copyX
    ? "Берём первое число x = " + x + "."
    : "База всегда даёт " + start + ".";
  frames.push({
    ports: initial,
    block: base,
    output: String(start),
    phase: "start",
    history: base + " = " + start,
    title: count ? "Начальное значение" : "Ноль повторов",
    note:
      origin +
      (count
        ? (plain ? " На столе " + start + "." : " Сохраняем его в z.") +
          " Число повторов — " +
          count +
          "."
        : " Сразу возвращаем " + start + "."),
  });
  for (const row of run.rows.slice(1)) {
    const k = row.index - 1;
    const z = run.rows[k].value;
    const inputs = ports(k, z, true);
    const picks = inputs
      .map((p, i) =>
        p[2]
          ? (one ? ["e₁²", "e₂²"] : ["e₁³", "e₂³", "e₃³"])[i] +
            "(" +
            inputs.map(([, v]) => v).join(", ") +
            ") = " +
            p[1]
          : "",
      )
      .filter(Boolean);
    const selection = plain
      ? "Берём текущее число " +
        z +
        ". Счётчик показывает, сколько шагов уже сделано."
      : op === "sign"
        ? "Для положительного аргумента шаг всегда даёт 1, входы можно не использовать."
        : picks.join(", ") +
          ". " +
          (usesX
            ? "Нужны параметр x и старое значение z."
            : op === "fact"
              ? "Счётчик k задаёт следующий множитель k + 1."
              : op === "pred"
                ? "Берём счётчик k, а не прошлый ответ."
                : "Берём только предыдущий ответ z.");
    const label = plain
      ? "Следующее число"
      : op === "sign"
        ? "Константа 1"
        : "Выбор проекций";
    frames.push({
      ports: inputs,
      block: plain ? "p" : one ? "h(k,z)" : "h(x,k,z)",
      output: "?",
      title: label,
      note: selection,
      phase: "take",
    });
    const value = String(row.value);
    const explain: Partial<Record<Operation, string>> = {
      sub:
        z === 0
          ? "На нуле предшественник даёт ноль."
          : "Уменьшаем прошлый ответ на единицу.",
      fact: "Умножаем " + z + " на следующий множитель " + (k + 1) + ".",
      pred: "Для входа " + (k + 1) + " возвращаем предыдущее число " + k + ".",
      add: "Прибавляем единицу к " + z + ".",
      mul: "Добавляем ещё одну группу из " + x + ".",
      pow: "Добавляем ещё один множитель " + x + ".",
      twice: "Дважды применяем следование.",
      sign: "Шаг выдаёт постоянную единицу.",
    };
    frames.push({
      ports: inputs,
      block: row.work,
      output: value,
      title: plain ? "Прибавляем один" : "Вычисляем шаг h",
      note: explain[op] + " Получаем " + value + ".",
      phase: "apply",
    });
    const last = row.index === count;
    frames.push({
      ports: ports(k + 1, row.value, false),
      block: plain
        ? "Шаг " + (k + 1)
        : one
          ? "F(" + (k + 1) + ")"
          : "F(" + x + ", " + (k + 1) + ")",
      output: value,
      feedback: inputs.length - 1,
      title: last ? "Ответ получен" : "Обновляем значения",
      note:
        (plain
          ? "Сделано шагов — " + (k + 1) + " из " + count
          : "Счётчик k увеличился с " + k + " до " + (k + 1)) +
        ". " +
        (last
          ? "Все повторы выполнены. Ответ " + value + "."
          : "В следующий шаг передаём " + value + " вместо " + z + "."),
      phase: "update",
      history:
        (plain
          ? "Шаг " + row.index
          : one
            ? "F(" + row.index + ")"
            : "F(" + x + ", " + row.index + ")") +
        " = " +
        (row.work === value ? "" : row.work + " = ") +
        value,
    });
  }
  return frames;
}

export function search(op: Operation, x: number, t: number, run: Run): Frame[] {
  const frames: Frame[] = [];
  for (const { index: y, work, value } of run.rows) {
    const ports: Port[] = [
      ["y", y, true],
      ["цель t", t, false],
    ];
    if (op !== "root") ports.unshift(["x", x, true]);
    frames.push({
      ports,
      block: work,
      output: "?",
      title: "Пробуем y = " + y,
      note:
        "Цель остаётся равной " +
        t +
        ". Вычисляем " +
        work +
        " для очередного кандидата.",
      phase: "take",
    });
    const equal = value === t;
    const last = y === run.rows.length - 1;
    frames.push({
      ports,
      block: work,
      output: String(value),
      title: equal ? "Совпадение" : "Сравниваем с целью",
      note:
        work +
        " = " +
        value +
        ". " +
        (equal
          ? "Значение совпало с целью. Вернём номер пробы y."
          : last
            ? "Совпадения нет. Можно ли найти его позднее?"
            : "Это не " + t + ". Увеличиваем y на один."),
      phase: "apply",
      history: work + " = " + value,
    });
    if (last)
      frames.push({
        ports: ports.map(([key, v]) => [key, v, equal && key === "y"]),
        block: equal ? "вернуть y" : "нет решения",
        output: equal ? String(y) : "↑",
        title: equal ? "Нашли ответ" : "Цель недостижима",
        note: run.result,
        phase: "stop",
      });
  }
  return frames;
}
