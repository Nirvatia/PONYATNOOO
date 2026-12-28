import assert from "node:assert/strict";
import test from "node:test";
import {
  basics,
  recurrence,
  search,
  illustrated,
  simple,
} from "../src/lib/flow.ts";
import { startFor, trace, units } from "../src/lib/functions.ts";

test("У каждого урока уникальный ключ и у каждого задания есть ответ", () => {
  assert.equal(new Set(units.map((u) => u.id)).size, units.length);
  for (const u of units) {
    assert.ok(u.checks.length && u.title && u.example && u.conclusion);
    for (const { prompt, answer, hint, options } of u.checks) {
      assert.ok(prompt && hint && answer);
      if (options) {
        assert.ok(options.includes(answer));
        assert.equal(new Set(options).size, options.length);
      } else assert.match(answer, /^\d+$/);
    }
  }
  for (let i = 14; i <= 21; i++) {
    assert.equal(units[startFor(i)].ticket, i === 19 ? 18 : i);
  }
});

test("Каждый шаг рекурсии совпадает с формулой, включая старт в нуле", () => {
  for (let x = 0; x <= 6; x++) {
    for (let n = 0; n <= 6; n++) {
      const expected = {
        add: (k) => x + k,
        mul: (k) => x * k,
        sub: (k) => Math.max(0, x - k),
        pow: (k) => x ** k,
        twice: (k) => x + 2 * k,
        sign: (k) => Number(k > 0),
        pred: (k) => Math.max(0, k - 1),
        fact: (k) => [1, 1, 2, 6, 24, 120, 720][k],
      };
      for (const [operation, f] of Object.entries(expected)) {
        const run = trace(operation, x, n);
        const { rows } = run;
        const frames = recurrence(operation, x, run);
        assert.equal(frames.length, 3 * n + 1);
        assert.equal(frames.at(-1).output, String(f(n)));
        for (let k = 0; k < n; k++) {
          const [take, apply, update] = frames.slice(3 * k + 1, 3 * k + 4);
          assert.deepEqual(
            take.ports.slice(-2).map((p) => p[1]),
            [k, f(k)],
          );
          assert.equal(apply.output, String(f(k + 1)));
          assert.equal(update.ports[update.feedback][1], f(k + 1));
          assert.equal(update.ports.at(-2)[1], k + 1);
        }
        assert.equal(rows.length, n + 1);
        for (const row of rows) assert.equal(row.value, f(row.index));
      }
    }
  }
});

test("Поиск возвращает первую пробу и различает недостижимую цель и нулевой ответ", () => {
  for (let x = 0; x <= 6; x++)
    for (let t = 0; t <= 16; t++) {
      const expected = { div: (y) => x * y, root: (y) => y * y };
      if (x >= 2) expected.log = (y) => x ** y;
      for (const [op, f] of Object.entries(expected)) {
        const { rows, result } = trace(op, x, t);
        const y = Array.from({ length: 17 }, (_, index) => index).find(
          (i) => f(i) === t,
        );
        assert.deepEqual(
          rows.map((r) => r.value),
          rows.map((_, i) => f(i)),
        );
        const last = search(op, x, t, { rows, result }).at(-1);
        assert.equal(last.output, y === undefined ? "↑" : String(y));
        if (y === undefined) {
          assert.match(result, /^↑/);
          assert.ok(rows.at(-1).value > t || (op === "div" && x === 0));
        } else {
          assert.equal(rows.length, y + 1);
          assert.ok(result.startsWith("Ответ " + y + " "));
        }
      }
    }
  assert.throws(() => trace("log", 1, 2), RangeError);
  assert.throws(() => trace("div", 2, NaN), RangeError);
});

test("Схема подсвечивает нужные проекции шага", () => {
  for (const [op, names] of Object.entries({
    add: ["z"],
    twice: ["z"],
    mul: ["x", "z"],
    pow: ["x", "z"],
    sub: ["z"],
    pred: ["k"],
    fact: ["k", "z"],
    sign: [],
  })) {
    const frame = recurrence(op, 4, trace(op, 4, 3))[1];
    assert.deepEqual(
      frame.ports.filter((p) => p[2]).map((p) => p[0]),
      names,
    );
  }
  for (const [i, n] of [4, 9, 6].entries()) {
    const [take, apply] = basics("projection", 0, i);
    assert.deepEqual(
      take.ports.filter((p) => p[2]).map((p) => p[1]),
      [n],
    );
    assert.equal(apply.output, String(n));
  }
});

test("Подстановка передаёт ответ дальше, зависшая проба блокирует поиск", () => {
  for (const x of [0, 1, 3, 9]) {
    for (const [op, expected] of Object.entries({
      input: x + 1,
      zero: 1,
      inputs: x,
      chain: x + 2,
      composition: x + 1,
      stuck: "↑",
    })) {
      const frames = basics(op, x, 1);
      assert.equal(frames.at(-1).output, String(expected));
      if (["chain", "composition", "zero"].includes(op))
        assert.equal(frames.at(-2).ports[0][1], Number(frames.at(-3).output));
    }
  }
  for (const op of Object.keys(simple))
    assert.ok(units.some((u) => illustrated[u.id] === op));
});
