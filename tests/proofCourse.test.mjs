import test from "node:test";
import assert from "node:assert/strict";
import { units, trace } from "../src/lib/functions.ts";
import { compareFormula, parseFormula } from "../src/lib/formula.ts";
import {
  tracks,
  paths,
  challenge,
  finishStep,
  advance,
  retry,
  initialAttempt,
  readAttempts,
  readyForBoard,
} from "../src/lib/proofCourse.ts";

test("Практикумы опираются на реальные уроки. У каждого варианта есть критерии и решение", () => {
  assert.equal(new Set(paths.map((p) => p.id)).size, paths.length);
  assert.equal(tracks.length, 10);
  assert.equal(paths.length - tracks.length, 4);
  for (const [i, p] of paths.entries()) {
    assert.ok(units.some((u) => u.id === p.after));
    const length = finishStep(i);
    for (let j = tracks[i] ? 4 : 0; j < length; j++) {
      const variant = challenge(i, 0, tracks[i] ? 0 : j);
      assert.ok(
        variant.criteria.length >= 3 &&
          variant.solution.length >= 2 &&
          variant.hint,
      );
      assert.notEqual(
        variant.prompt,
        challenge(i, 1, tracks[i] ? 0 : j).prompt,
      );
    }
  }
});
test("В каждой строке проверяется правая часть, принимаются разные записи", () => {
  for (const t of tracks) {
    for (const f of [t.fill[1], ...t.build[1]]) {
      assert.equal(
        compareFormula(f, f.sample, t.id === "compose"),
        "",
        t.id + " " + f.label,
      );
      assert.ok(compareFormula(f, "9999", t.id === "compose"));
    }
  }
  const proof = tracks.find((t) => t.id === "compose");
  assert.equal(compareFormula(proof.build[1][0], "p(e₃³(x,y,z))", true), "");
  assert.ok(compareFormula(proof.build[1][0], "z+1", true));
  const sum = tracks.find((t) => t.id === "sum");
  assert.equal(compareFormula(sum.build[1][1], "1 + z + k"), "");
  assert.match(compareFormula(sum.build[1][1], "z+k"), /требуется 1/);
  const cases = tracks.find((t) => t.id === "cases");
  assert.equal(compareFormula(cases.fill[1], "Z(A)"), "");
  assert.equal(compareFormula(cases.build[1][0], "E(x,y)"), "");
});
test("Кандидат для завершения может отличаться от первого ответа", () => {
  const witness = tracks.find((t) => t.id === "witness");
  const [candidate, first] = witness.build[1];
  assert.equal(compareFormula(candidate, "t+x"), "");
  assert.equal(compareFormula(candidate, "t+x*sg(t)"), "");
  assert.match(compareFormula(candidate, "t"), /кандидат/);
  assert.match(compareFormula(first, "x"), /требуется 0/);
  const other = tracks.find((t) => t.id === "distance");
  assert.equal(compareFormula(other.build[1][0], "x+t"), "");
  assert.ok(compareFormula(other.build[1][0], "x∸t"));
});
test("Язык формул допускает только натуральные выражения и заданные входы", () => {
  assert.equal(parseFormula("2x + p(у) · 3", "xy")({ x: 3, y: 2 }), 15);
  assert.equal(parseFormula("D(y,x) + (x ∸ y)", "xy")({ x: 1, y: 3 }), 2);
  assert.equal(parseFormula("p(e₁¹)", "x")({ x: 3 }), 4);
  assert.equal(parseFormula("y²", "y")({ y: 3 }), 9);
  for (const s of [
    "",
    "()",
    "x−1",
    "g(x)",
    "x+z",
    "x/0",
    "e₃²",
    "e₀¹",
    "p()",
    "y**2",
    "x^99",
    "p(x,y)",
    "x)",
    "x+".repeat(200),
    "constructor",
    "1.5",
    "x;{}",
  ]) {
    assert.throws(() => parseFormula(s, "xy"), s);
  }
  assert.throws(() => parseFormula("999999999^6", "")({}));
});
test("Черновики, помощь и повторение сохраняются отдельно от просмотра уроков", () => {
  const tomorrow = "2026-12-29";
  const a = {
    ...initialAttempt(),
    step: 4,
    hint: true,
    assisted: true,
    text: "Моё решение",
    revealed: true,
  };
  const state = readAttempts({
    repeat: a,
    bad: 42,
    guard: { step: 53, fields: [null] },
  });
  assert.deepEqual(state.repeat, a);
  assert.equal(state.bad, undefined);
  assert.equal(state.guard.step, 0);
  const solved = advance(1, state.repeat, tomorrow);
  assert.equal(solved.level, "help");
  assert.equal(solved.due, tomorrow);
  assert.deepEqual(readAttempts({ repeat: solved }).repeat.submissions, [
    "Моё решение",
  ]);
  const fresh = retry(solved, true);
  assert.equal(fresh.variant, 1);
  assert.equal(fresh.text, "");
  assert.equal(fresh.assisted, false);
  assert.equal(fresh.due, "");
  assert.equal(fresh.step, 4);
  assert.equal(
    advance(1, { ...fresh, revealed: true, text: "Другой ответ" }, tomorrow)
      .level,
    "solo",
  );
  const i = paths.length - 1;
  const partial = advance(i, { ...a, step: 0 }, tomorrow);
  assert.equal(partial.level, "read");
  assert.equal(partial.assisted, true);
  assert.equal(partial.due, "");
});
test("Задачи у доски учитывают подготовку и схему урока 10 можно повторить", () => {
  const all = units.map((u) => u.id);
  const ids = Array.from({ length: 22 }, (_, i) => "board-" + i);
  assert.equal(ids.filter((id) => readyForBoard(id, ["input"])).length, 0);
  assert.equal(ids.filter((id) => readyForBoard(id, all)).length, 19);
  assert.equal(readyForBoard("board-0", ["subtract"]), false);
  assert.equal(readyForBoard("board-0", ["pred", "subtract"]), true);
  assert.equal(trace("add", 8, 1).rows.at(-1).value, 9);
});

test("Ограничение области требует вычислить V даже при нулевой добавке", () => {
  const field = tracks.find((t) => t.id === "guard").build[1][1];
  assert.equal(compareFormula(field, "y+x+0*V"), "");
  assert.match(compareFormula(field, "x+y"), /нужен пропуск/);
});
