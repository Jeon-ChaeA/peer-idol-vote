// 순위 계산 (순수 함수 — DB/프레임워크 의존 없음, tests/ranking.test.mjs에서 검증)
//
// 규칙 (docs/SPEC.md 4장)
// - 1라운드 득표순. 득표 0명은 순위에서 제외.
// - 1등 동점이면 동점자만 후보로 결선. 결선에서 또 1등 동점이면 그 동점자끼리 다시 결선.
// - 결선에서 1등이 아닌 사람은 결선 득표순으로 이어서 순위를 받는다.
// - 2·3등 동점은 공동 순위(competition ranking: 1,2,2,4…). 3등 이내만 수상.
// - 마스터가 동점을 그대로 확정(tieAccepted)하면 남은 1등 동점은 공동 1등.

export type RoundTally = {
  kind: "main" | "runoff";
  /** 결선 후보. main이면 null */
  candidates: string[] | null;
  /** nomineeId → 득표수 */
  votes: Record<string, number>;
};

export type Placement = { memberId: string; rank: number };

export type Standings =
  | { status: "no_votes" }
  | { status: "needs_runoff"; tied: string[] }
  | { status: "final"; placements: Placement[] };

export const MAX_RANK = 3;

/** 득표수 내림차순으로 묶음. 같은 득표수는 한 그룹. */
export function groupByVotes(ids: string[], votes: Record<string, number>): string[][] {
  const byCount = new Map<number, string[]>();
  for (const id of ids) {
    const n = votes[id] ?? 0;
    const group = byCount.get(n);
    if (group) group.push(id);
    else byCount.set(n, [id]);
  }
  return [...byCount.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, group]) => group.sort());
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every((x) => s.has(x));
}

/**
 * @param rounds 마감된 라운드만, 진행 순서대로 (rounds[0]은 main)
 */
export function computeStandings(rounds: RoundTally[], tieAccepted: boolean): Standings {
  const main = rounds[0];
  if (!main || main.kind !== "main") return { status: "no_votes" };

  const nominees = Object.keys(main.votes).filter((id) => (main.votes[id] ?? 0) > 0);
  if (nominees.length === 0) return { status: "no_votes" };

  const runoffs = rounds.slice(1).filter((r) => r.kind === "runoff");
  const mainGroups = groupByVotes(nominees, main.votes);

  // 1등 그룹을 결선 결과로 차례차례 풀어낸다
  let pendingTie: string[] | null = null;
  const resolve = (group: string[], runoffIndex: number): string[][] => {
    if (group.length === 1) return [group];
    const runoff = runoffs[runoffIndex];
    if (runoff && runoff.candidates && sameSet(runoff.candidates, group)) {
      const groups = groupByVotes(group, runoff.votes);
      return [...resolve(groups[0], runoffIndex + 1), ...groups.slice(1)];
    }
    if (!tieAccepted) pendingTie = [...group].sort();
    return [group];
  };

  const ordered = [...resolve(mainGroups[0], 0), ...mainGroups.slice(1)];
  if (pendingTie) return { status: "needs_runoff", tied: pendingTie };

  const placements: Placement[] = [];
  let position = 1;
  for (const group of ordered) {
    if (position > MAX_RANK) break;
    for (const memberId of group) placements.push({ memberId, rank: position });
    position += group.length;
  }
  return { status: "final", placements };
}
