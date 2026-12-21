import { canonicalMath, parseMarkdown, renderMath } from "./markdown";
import { tickets } from "./tickets";

export type Segment = { type: "text" | "math"; value: string };
export interface RewritePart {
  id: string;
  expected: string;
  segments: Segment[];
  formulas: string[];
  label: string;
}

type MarkdownToken = ReturnType<typeof parseMarkdown>[number];

function inlineSegments(token: MarkdownToken): Segment[] {
  return (token.children ?? []).flatMap((child): Segment[] => {
    if (child.type === "math_inline")
      return [{ type: "math", value: child.content }];
    if (child.type === "text" || child.type === "code_inline")
      return child.content ? [{ type: "text", value: child.content }] : [];
    if (child.type === "softbreak" || child.type === "hardbreak")
      return [{ type: "text", value: " " }];
    return [];
  });
}

const encode = (segments: Segment[]) =>
  segments
    .map((segment) =>
      segment.type === "math" ? `$${segment.value}$` : segment.value,
    )
    .join("");

function fingerprint(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++)
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

/** Partition text on word boundaries; mathematical expressions remain atomic. */
function splitBlock(segments: Segment[], limit = 340): Segment[][] {
  const units: Segment[] = segments.flatMap((segment): Segment[] =>
    segment.type === "math"
      ? [segment]
      : (segment.value.match(/\s+|\S+/gu) ?? []).map((value) => ({
          type: "text",
          value,
        })),
  );
  const chunks: Segment[][] = [];
  let current: Segment[] = [];
  let length = 0;
  const flush = () => {
    if (encode(current).trim()) chunks.push(current);
    current = [];
    length = 0;
  };
  for (const unit of units) {
    const size = unit.value.length + (unit.type === "math" ? 2 : 0);
    if (length + size > limit && length > 100 && unit.value.trim()) flush();
    const previous = current[current.length - 1];
    if (unit.type === "text" && previous?.type === "text")
      previous.value += unit.value;
    else current.push({ ...unit });
    length += size;
  }
  flush();
  return chunks;
}

export function makeRewriteParts(markdown: string): RewritePart[] {
  const tokens = parseMarkdown(markdown);
  const blocks: { segments: Segment[]; label: string }[] = [];
  let row: Segment[] | undefined;
  let cellCount = 0;
  for (const token of tokens) {
    if (token.type === "tr_open") {
      row = [];
      cellCount = 0;
    } else if (token.type === "tr_close" && row) {
      blocks.push({ segments: row, label: "Строка таблицы" });
      row = undefined;
    } else if (token.type === "inline") {
      // The final source citation is bibliographic metadata, not part of the exam answer.
      if (
        /^\s*\*(?:Источники?|Дополнено самостоятельно)(?:[:.]|\s)/u.test(
          token.content,
        )
      )
        continue;
      const segments = inlineSegments(token);
      if (row) {
        if (cellCount++) row.push({ type: "text", value: " | " });
        row.push(...segments);
      } else blocks.push({ segments, label: "Текст ответа" });
    } else if (token.type === "math_block") {
      blocks.push({
        segments: [{ type: "math", value: token.content }],
        label: "Формула",
      });
    }
  }
  return blocks
    .flatMap((block) =>
      splitBlock(block.segments).map((segments) => ({
        segments,
        label: block.label,
      })),
    )
    .map(({ segments, label }, index) => {
      const expected = encode(segments).trim();
      return {
        id: `${index + 1}-${fingerprint(expected)}`,
        expected,
        segments,
        formulas: segments
          .filter((segment) => segment.type === "math")
          .map((segment) => segment.value),
        label,
      };
    });
}

export const rewriteParts = Object.fromEntries(
  tickets.map((ticket) => [ticket.id, makeRewriteParts(ticket.markdown)]),
) as Record<number, RewritePart[]>;

const unicodeMath: Record<string, string> = {
  Φ: "\\Phi",
  Ψ: "\\Psi",
  Υ: "\\Upsilon",
  σ: "\\sigma",
  τ: "\\tau",
  α: "\\alpha",
  β: "\\beta",
  γ: "\\gamma",
  δ: "\\delta",
  λ: "\\lambda",
  μ: "\\mu",
  χ: "\\chi",
  Ω: "\\Omega",
  Δ: "\\Delta",
  "∀": "\\forall",
  "∃": "\\exists",
  "¬": "\\neg",
  "∨": "\\lor",
  "∧": "\\land",
  "→": "\\to",
  "↔": "\\leftrightarrow",
  "⇔": "\\iff",
  "≡": "\\equiv",
  "∈": "\\in",
  "∉": "\\notin",
  "⊆": "\\subseteq",
  "⊂": "\\subset",
  "∪": "\\cup",
  "∩": "\\cap",
  "×": "\\times",
  "≠": "\\ne",
  "≤": "\\le",
  "≥": "\\ge",
  "↓": "\\downarrow",
  "↑": "\\uparrow",
  "∅": "\\varnothing",
  "∞": "\\infty",
  "∖": "\\setminus",
  "·": "\\cdot",
  "…": "\\ldots",
};

const aliases: Record<string, string> = {
  "\\vee": "\\lor",
  "\\wedge": "\\land",
  "\\rightarrow": "\\to",
  "\\leq": "\\le",
  "\\geq": "\\ge",
  "\\neq": "\\ne",
  "\\emptyset": "\\varnothing",
  "\\lnot": "\\neg",
  "\\dots": "\\ldots",
};

interface DiffToken {
  value: string;
  key: string;
  space: string;
}
export interface DiffSpan {
  text: string;
  state: "correct" | "missing" | "extra";
}

/** Whitespace in prose is optional; the mathematical tokens and delimiters must match. */
function tokenize(value: string): DiffToken[] {
  const tokens: DiffToken[] = [];
  let math = false;
  let space = "";
  for (const match of value
    .normalize("NFC")
    .matchAll(/\$\$|\$|\\[A-Za-z]+|\\[^\s]|[\p{L}\p{M}\p{N}]+|\s+|[^\s]/gu)) {
    const token = match[0];
    if (/^\s+$/u.test(token)) {
      space += token;
      continue;
    }
    if (token === "$" || token === "$$") {
      tokens.push({
        value: token,
        key: math ? "formula:end" : "formula:start",
        space,
      });
      math = !math;
      space = "";
      continue;
    }
    const key = math
      ? `math:${aliases[token] ?? unicodeMath[token] ?? token}`
      : `text:${token}`;
    tokens.push({ value: token, key, space });
    space = "";
  }
  return tokens;
}

export function matchesRewrite(expected: string, actual: string): boolean {
  const left = tokenize(expected),
    right = tokenize(actual);
  if (
    left.length === right.length &&
    left.every((token, index) => token.key === right[index].key)
  )
    return true;
  // Accept equivalent TeX encodings of the same displayed formula (e.g. \bar\sigma and \bar{\sigma}).
  const first = previewSegments(expected.trim()),
    second = previewSegments(actual.trim());
  return (
    first.length === second.length &&
    first.every((segment, i) => {
      const other = second[i];
      if (segment.type !== other.type) return false;
      if (segment.type === "math") {
        const expectedMath = canonicalMath(segment.value);
        return (
          expectedMath !== null && expectedMath === canonicalMath(other.value)
        );
      }
      const a = tokenize(segment.value),
        b = tokenize(other.value);
      return (
        a.length === b.length && a.every((token, j) => token.key === b[j].key)
      );
    })
  );
}

/** Align words, punctuation and math commands so one missing token doesn't mark the rest red. */
export function compareRewrite(expected: string, actual: string) {
  const left = tokenize(expected),
    right = tokenize(actual);
  const matrix = Array.from(
    { length: left.length + 1 },
    () => new Uint16Array(right.length + 1),
  );
  for (let i = left.length - 1; i >= 0; i--)
    for (let j = right.length - 1; j >= 0; j--) {
      matrix[i][j] =
        left[i].key === right[j].key
          ? 1 + matrix[i + 1][j + 1]
          : Math.max(matrix[i + 1][j], matrix[i][j + 1]);
    }
  const target: DiffSpan[] = [],
    typed: DiffSpan[] = [];
  let i = 0,
    j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i].key === right[j].key) {
      target.push({ text: left[i].space + left[i].value, state: "correct" });
      typed.push({ text: right[j].space + right[j].value, state: "correct" });
      i++;
      j++;
    } else if (
      i < left.length &&
      (j === right.length || matrix[i + 1][j] >= matrix[i][j + 1])
    ) {
      target.push({ text: left[i].space + left[i].value, state: "missing" });
      i++;
    } else {
      typed.push({ text: right[j].space + right[j].value, state: "extra" });
      j++;
    }
  }
  return {
    target,
    typed,
    matched: matrix[0][0],
    total: left.length,
    correct: matchesRewrite(expected, actual),
  };
}

/** Preview text and TeX separately, without treating user-entered Markdown or HTML as markup. */
export function previewSegments(value: string): Segment[] {
  const segments: Segment[] = [];
  let offset = 0;
  for (const match of value.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g)) {
    if (match.index > offset)
      segments.push({ type: "text", value: value.slice(offset, match.index) });
    segments.push({ type: "math", value: match[1] ?? match[2] });
    offset = match.index + match[0].length;
  }
  if (offset < value.length)
    segments.push({ type: "text", value: value.slice(offset) });
  return segments;
}

export interface MathKey {
  label: string;
  insert: string;
  caret?: number;
  math?: string;
}
const commonKeys: MathKey[] = [
  { label: "xₙ", insert: "_{}", caret: 2, math: "x_n" },
  { label: "xⁿ", insert: "^{}", caret: 2, math: "x^n" },
  { label: "Дробь", insert: "\\frac{}{}", caret: 6, math: "\\frac{a}{b}" },
  { label: "Черта", insert: "\\bar{}", caret: 5, math: "\\bar\\sigma" },
  {
    label: "Система",
    insert: "\\begin{cases}\n\n\\end{cases}",
    caret: 14,
    math: "\\begin{cases}a\\\\b\\end{cases}",
  },
  { label: "Новая строка", insert: "\\\\" },
  { label: "{ }", insert: "{}", caret: 1 },
  { label: "( )", insert: "()", caret: 1 },
  { label: "[ ]", insert: "[]", caret: 1 },
  { label: "&", insert: "\\&", math: "\\&" },
  { label: "Выравнивание &", insert: "&" },
];

export function mathKeys(formulas: string[]): MathKey[] {
  const commands = [
    ...new Set(
      formulas.flatMap((formula) =>
        [...formula.matchAll(/\\[a-zA-Z]+/g)].map((match) => match[0]),
      ),
    ),
  ];
  const keys = commands
    .filter(
      (command) => !["\\frac", "\\bar", "\\begin", "\\end"].includes(command),
    )
    .map((command): MathKey => ({
      label: command,
      insert: `${command} `,
      math: command,
    }));
  const symbols = [
    ...new Set(
      formulas.join("").match(/[α-ωΑ-Ω∀∃¬∨∧→↔≡∈∉⊆⊂∪∩×≠≤≥↓↑∅∞]/gu) ?? [],
    ),
  ];
  const typedKeys = [
    ...new Set(
      formulas
        .map((formula) =>
          formula
            .replace(/\\(?:begin|end)\{[^}]+\}/g, "")
            .replace(/\\[a-zA-Z]+/g, ""),
        )
        .join("")
        .match(/[a-zA-Z0-9=+\-*/<>.,:;|()]/g) ?? [],
    ),
  ];
  return [
    ...keys,
    ...symbols.map((symbol) => ({
      label: symbol,
      insert: unicodeMath[symbol] ? `${unicodeMath[symbol]} ` : symbol,
      math: unicodeMath[symbol] ?? symbol,
    })),
    ...typedKeys.map((key) => ({ label: key, insert: key })),
    ...commonKeys,
  ];
}

export function keyPreview(key: MathKey): string | undefined {
  if (!key.math || canonicalMath(key.math) === null) return undefined;
  const html = renderMath(key.math);
  return html.includes("katex-error") ? undefined : html;
}
