import assert from "node:assert/strict";
import test from "node:test";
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
      };
      for (const [operation, f] of Object.entries(expected)) {
        const { rows } = trace(operation, x, n);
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
