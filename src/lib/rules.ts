// 투표 규칙 상수 (DB 함수 submit_votes와 값을 맞춰야 한다: supabase/migrations/0003_multi_vote.sql)
export const PICKS_PER_PERSON = 3; // 1라운드에서 한 사람이 뽑는 인원
export const PICKS_IN_RUNOFF = 1; // 결선투표에서 뽑는 인원
export const COMMENT_MIN = 10;
export const COMMENT_MAX = 500;

/** 이번 라운드에서 뽑아야 하는 인원 (고를 수 있는 동료 수보다 많을 수 없다) */
export function requiredPicks(kind: "main" | "runoff", optionCount: number): number {
  return Math.min(kind === "runoff" ? PICKS_IN_RUNOFF : PICKS_PER_PERSON, optionCount);
}
