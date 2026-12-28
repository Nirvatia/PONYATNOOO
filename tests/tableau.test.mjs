import test from "node:test";
import assert from "node:assert/strict";
import {
  parseFormula,
  root,
  leaves,
  rule,
  expand,
  nextStep,
  exampleFor,
  valuations,
  evaluate,
} from "../src/lib/tableau.ts";

test("Приоритет и порядок связок, проверка ввода", () => {
  assert.equal(
    parseFormula("!A & B | c -> d -> a").text,
    "(((¬A ∧ B) ∨ C) → (D → A))",
  );
  for (const bad of [
    "",
    "A &",
    "A)",
    "(A | B",
    "A B",
    "A+B",
    "A&B&C&D&E",
    "¬".repeat(9) + "A",
  ])
    assert.throws(() => parseFormula(bad));
});
test("При каждом шаге дерево сохраняет все допустимые оценки", () => {
  const seeds = [
    "A",
    "¬A",
    "B",
    "¬B",
    "(A ∨ B)",
    "(A ∧ ¬B)",
    "(A → B)",
    "¬(B → C)",
  ];
  for (const a of seeds)
    for (const b of seeds)
      for (const expression of [
        a + "→" + b,
        a + "∧" + b,
        a + "∨" + b,
        "¬(" + a + "→" + b + ")",
      ])
        for (const bit of [0, 1]) {
          const f = parseFormula(expression);
          const rows = valuations(f);
          let current = root(f, bit);
          let step = 0;
          for (;;) {
            const tips = leaves(current);
            for (const v of rows)
              assert.equal(
                tips.some(
                  (leaf) =>
                    !leaf.conflict &&
                    leaf.marks.every((m) => evaluate(m.formula, v) === m.bit),
                ),
                evaluate(f, v) === bit,
                f.text,
              );
            const next = nextStep(current);
            if (!next) break;
            assert.ok(step++ < 100);
            const { leaf, chosen } = next;
            current = expand(current, leaf.path, chosen.id);
          }
          for (const leaf of leaves(current)) {
            if (leaf.conflict) {
              assert.equal(
                leaf.conflict[0].formula.text,
                leaf.conflict[1].formula.text,
              );
              assert.notEqual(leaf.conflict[0].bit, leaf.conflict[1].bit);
            } else assert.equal(evaluate(f, exampleFor(leaf)), bit);
          }
        }
});
test("После развилки раскрываем выбранную ветвь независимо от второй", () => {
  const first = root(parseFormula("(A → B) ∧ (B → A)"), 0);
  assert.ok(rule(first.own[0]).branching);
  const split = expand(first, "0", "r");
  const copy = expand(split, "01", "rr");
  assert.equal(leaves(first).length, 1);
  assert.equal(leaves(split)[1].pending.length, 1);
  assert.equal(leaves(copy)[1].pending.length, 0);
  assert.equal(leaves(copy)[0].pending.length, 1);
});
