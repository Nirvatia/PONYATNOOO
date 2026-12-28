export type Bit = 0 | 1;
export interface Formula {
  text: string;
  op: string;
  args: Formula[];
}
export type Valuation = Record<string, Bit>;
export function parseFormula(source: string): Formula {
  const tokens = source
    .replaceAll("->", "→")
    .replace(/[&*]/g, "∧")
    .replaceAll("|", "∨")
    .replace(/[!~]/g, "¬")
    .replace(/\s/g, "")
    .toUpperCase();
  if (!tokens) throw Error("Введите формулу.");
  if (tokens.length > 80) throw Error("Сократите запись до 80 символов.");
  let index = 0,
    ops = 0;
  const priority: Record<string, number> = { "→": 1, "∨": 2, "∧": 3 };
  function term(min = 1): Formula {
    const t = tokens[index++];
    let left: Formula;
    if (t === "(") {
      left = term();
      if (tokens[index++] !== ")")
        throw Error("Не хватает закрывающей скобки.");
    } else if (t === "¬") {
      ops++;
      const child = term(4);
      left = { text: "¬" + child.text, op: t, args: [child] };
    } else if (t && /^[A-Z]$/.test(t)) {
      left = { text: t, op: t, args: [] };
    } else throw Error("Ожидается латинская буква, отрицание или скобка.");
    while (priority[tokens[index]] >= min) {
      ops++;
      const op = tokens[index++];
      const right = term(priority[op] + (op === "→" ? 0 : 1));
      left = {
        text: "(" + left.text + " " + op + " " + right.text + ")",
        op,
        args: [left, right],
      };
    }
    return left;
  }
  const result = term();
  if (index !== tokens.length)
    throw Error("Проверьте связки и скобки в конце формулы.");
  if (ops > 8 || atoms(result).length > 4)
    throw Error("Для разбора возьмите до четырёх разных букв и восьми связок.");
  return result;
}
export function atoms(f: Formula) {
  return [...new Set(f.text.match(/[A-Z]/g))].sort();
}
export function evaluate(f: Formula, v: Valuation): Bit {
  if (!f.args.length) return v[f.op];
  const [a, b] = f.args.map((part) => evaluate(part, v));
  switch (f.op) {
    case "¬":
      return a ? 0 : 1;
    case "∧":
      return a && b;
    case "∨":
      return a || b;
    default:
      return a ? b : 1;
  }
}
export function valuations(f: Formula) {
  const keys = atoms(f);
  return Array.from(
    { length: 2 ** keys.length },
    (_, n) =>
      Object.fromEntries(
        keys.map((key, i) => [key, (n >> (keys.length - 1 - i)) & 1]),
      ) as Valuation,
  );
}

export interface Mark {
  formula: Formula;
  bit: Bit;
  id: string;
}
function mark(formula: Formula, bit: Bit, id: string): Mark {
  return { formula, bit, id };
}
export function rule(m: Mark) {
  const {
    formula: { op, args },
    bit,
    id,
  } = m;
  if (!args.length) throw Error("Атом дальше не раскрывается.");
  const branching = op === "∧" ? bit === 0 : op === "¬" ? false : bit === 1;
  const left = mark(
    args[0],
    op === "¬" || op === "→" ? (bit ? 0 : 1) : bit,
    id + "l",
  );
  const right = args[1] && mark(args[1], bit, id + "r");
  const why = {
    "¬": "Отрицание меняет отметку на противоположную.",
    "∧": bit
      ? "Для истины нужны обе единицы."
      : "Достаточно нуля хотя бы у одной части.",
    "∨": bit
      ? "Подойдёт единица хотя бы у одной части."
      : "Для ложности нужны два нуля.",
    "→": bit
      ? "Либо посылка ложна, либо заключение истинно."
      : "Единственный вариант — истинная посылка и ложное заключение.",
  }[op];
  return {
    branching,
    why,
    children: branching ? [[left], [right]] : [right ? [left, right] : [left]],
  };
}

export interface Branch {
  path: string;
  own: Mark[];
  children: Branch[];
  pending: Mark[];
  conflict?: [Mark, Mark];
  marks: Mark[];
  expanded?: Mark;
}
function makeBranch(
  path: string,
  own: Mark[],
  marks: Mark[],
  pending: Mark[],
): Branch {
  const all = marks.concat(own);
  const items = pending.concat(own.filter((m) => m.formula.args.length));
  for (const m of own) {
    const opposite = all.find(
      (p) => p.bit !== m.bit && p.formula.text === m.formula.text,
    );
    if (opposite)
      return {
        path,
        own,
        children: [],
        pending: [],
        marks: all,
        conflict: [opposite, m],
      };
  }
  // An expansion is redundant if an entire alternative is already on this path.
  const needed = items.filter(
    (m) =>
      !rule(m).children.some((group) =>
        group.every((child) =>
          all.some(
            (a) => a.bit === child.bit && a.formula.text === child.formula.text,
          ),
        ),
      ),
  );
  return { path, own, children: [], pending: needed, marks: all };
}
export function root(f: Formula, b: Bit): Branch {
  return makeBranch("0", [mark(f, b, "r")], [], []);
}
export function leaves(node: Branch): Branch[] {
  return node.children.length ? node.children.flatMap(leaves) : [node];
}
export function expand(node: Branch, path: string, id: string): Branch {
  if (node.children.length)
    return {
      ...node,
      children: node.children.map((c) =>
        path.startsWith(c.path) ? expand(c, path, id) : c,
      ),
    };
  const chosen = node.pending.find((m) => m.id === id);
  if (!chosen || node.path !== path) throw Error("Этот шаг недоступен.");
  const rest = node.pending.filter((m) => m !== chosen);
  const children = rule(chosen).children.map((group, i) =>
    makeBranch(path + i, group, node.marks, rest),
  );
  return { ...node, children, expanded: chosen };
}
export function nextStep(tree: Branch) {
  const leaf = leaves(tree).find((l) => l.pending.length);
  if (!leaf) return;
  return {
    leaf,
    chosen: leaf.pending.find((m) => !rule(m).branching) ?? leaf.pending[0],
  };
}
export function exampleFor(leaf: Branch): Valuation {
  if (leaf.pending.length || leaf.conflict || leaf.children.length)
    throw Error("Нужна финальная открытая ветка.");
  const v: Valuation = {};
  for (const key of atoms(leaf.marks[0].formula))
    v[key] = leaf.marks.find((m) => m.formula.text === key)?.bit ?? 0;
  return v;
}
