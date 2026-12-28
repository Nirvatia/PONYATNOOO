import assert from "node:assert/strict";
import test from "node:test";
import { checkProof, exercises } from "../src/lib/exercises.ts";
import { migrateRewrite } from "../src/lib/rewriteMigration.ts";

const proofs = exercises.filter((exercise) => exercise.mode === "proof");

test("Каждый план доказательства принимается целиком, без пропусков и повторов", () => {
  assert.equal(proofs.length, 21);
  for (const proof of proofs) {
    const { steps, id } = proof;
    assert.ok(checkProof(proof, steps).correct, id);
    assert.ok(!checkProof(proof, steps.slice(1)).correct, id);
    assert.ok(!checkProof(proof, [...steps].reverse()).correct, id);
    assert.ok(!checkProof(proof, [...steps.slice(1), steps[1]]).correct, id);
    assert.ok(!checkProof(proof, [...steps, "лишнее"]).correct, id);
  }
});

test("Независимые части можно переставлять, но нельзя использовать ещё не доказанное", () => {
  for (const [ticket, order] of [
    [5, [0, 2, 1, 3, 4]],
    [6, [0, 1, 3, 2, 4]],
    [7, [0, 1, 3, 2, 4]],
    [14, [0, 2, 3, 1, 4]],
    [14, [0, 2, 1, 3, 4]],
    [15, [0, 1, 4, 3, 2]],
  ]) {
    const proof = proofs.find((p) => p.ticket === ticket);
    assert.ok(
      checkProof(
        proof,
        order.map((i) => proof.steps[i]),
      ).correct,
      proof.id,
    );
  }
  const induction = proofs.find((p) => p.ticket === 14);
  const result = checkProof(
    induction,
    [0, 3, 2, 1, 4].map((i) => induction.steps[i]),
  );
  assert.equal(result.correct, false);
  assert.deepEqual(result.valid, [true, false, true, true, true]);
});

test("Зачёт и черновики сохраняются после правок текста и вставки нового фрагмента", () => {
  const old = {
    active: "18-2s7xtn",
    completed: ["1-198j7ag", "19-tgy4bx"],
    drafts: { "18-2s7xtn": "черновик", другой: "текст" },
  };
  const migrated = migrateRewrite(15, old);
  assert.deepEqual(migrated, {
    active: "19-2s7xtn",
    completed: ["1-710j74", "20-tgy4bx"],
    drafts: { "19-2s7xtn": "черновик", другой: "текст" },
  });
  assert.deepEqual(migrateRewrite(15, migrated), migrated);
  assert.deepEqual(migrateRewrite(1, old), old);
});

test("Миграция сохраняет более поздний черновик и не дублирует зачёт", () => {
  const drafts = { "1-mxt2l0": "первая версия", "1-117gf17": "вторая версия" };
  const result = migrateRewrite(2, {
    drafts,
    active: "1-mxt2l0",
    completed: Object.keys(drafts),
  });
  assert.deepEqual(result.drafts, drafts);
  assert.deepEqual(result.completed, ["1-117gf17"]);
  assert.equal(result.active, "1-117gf17");
});
