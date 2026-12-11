// 실행: npm test  (Node 22.18+ 내장 TypeScript 타입 제거 기능 사용)
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStandings } from "../src/lib/ranking.ts";

const main = (votes) => ({ kind: "main", candidates: null, votes });
const runoff = (candidates, votes) => ({ kind: "runoff", candidates, votes });
const ranks = (s) =>
  s.status === "final" ? Object.fromEntries(s.placements.map((p) => [p.memberId, p.rank])) : s;

test("표가 없으면 no_votes", () => {
  assert.deepEqual(computeStandings([main({})], false), { status: "no_votes" });
  assert.deepEqual(computeStandings([], false), { status: "no_votes" });
});

test("단독 1등 + 공동 2등", () => {
  const s = computeStandings([main({ A: 5, B: 3, C: 3, D: 1 })], false);
  assert.deepEqual(ranks(s), { A: 1, B: 2, C: 2 });
});

test("공동 3등은 모두 수상, 그 다음은 탈락", () => {
  const s = computeStandings([main({ A: 5, B: 4, C: 2, D: 2, E: 1 })], false);
  assert.deepEqual(ranks(s), { A: 1, B: 2, C: 3, D: 3 });
});

test("1등 동점이면 결선 필요", () => {
  const s = computeStandings([main({ A: 5, B: 5, C: 3 })], false);
  assert.deepEqual(s, { status: "needs_runoff", tied: ["A", "B"] });
});

test("결선으로 1·2등 확정, 3등은 1라운드 순위", () => {
  const s = computeStandings(
    [main({ A: 5, B: 5, C: 3, D: 3, E: 1 }), runoff(["A", "B"], { B: 7, A: 4 })],
    false,
  );
  assert.deepEqual(ranks(s), { B: 1, A: 2, C: 3, D: 3 });
});

test("결선에서 또 동점이면 그 동점자끼리 재결선", () => {
  const rounds = [main({ A: 4, B: 4, C: 4, D: 1 }), runoff(["A", "B", "C"], { A: 5, B: 5, C: 2 })];
  assert.deepEqual(computeStandings(rounds, false), { status: "needs_runoff", tied: ["A", "B"] });

  rounds.push(runoff(["A", "B"], { A: 3, B: 9 }));
  assert.deepEqual(ranks(computeStandings(rounds, false)), { B: 1, A: 2, C: 3 });
});

test("결선에서 아무도 표를 못 받아도 후보는 순위에 포함", () => {
  const s = computeStandings([main({ A: 2, B: 2 }), runoff(["A", "B"], { A: 1 })], false);
  assert.deepEqual(ranks(s), { A: 1, B: 2 });
});

test("동점 확정(tieAccepted)이면 공동 1등", () => {
  const s = computeStandings([main({ A: 5, B: 5, C: 3, D: 2 })], true);
  assert.deepEqual(ranks(s), { A: 1, B: 1, C: 3 });
});

test("3명 이상 1등 동점 확정이면 그 아래는 탈락", () => {
  const s = computeStandings([main({ A: 3, B: 3, C: 3, D: 2 })], true);
  assert.deepEqual(ranks(s), { A: 1, B: 1, C: 1 });
});
