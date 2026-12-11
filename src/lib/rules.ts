// 투표 규칙 상수 (DB 함수 submit_votes와 값을 맞춰야 한다: supabase/migrations/0004_rolling_paper.sql)
export const PICKS_PER_PERSON = 3; // 1라운드 최애 픽 인원
export const PICKS_IN_RUNOFF = 1; // 결선투표에서 뽑는 인원
export const PAPER_MIN = 5; // 롤링페이퍼 한 장 최소 글자 수
export const PAPER_MAX = 300; // 롤링페이퍼 한 장 최대 글자 수

/** 이번 라운드에서 뽑아야 하는 인원 (고를 수 있는 동료 수보다 많을 수 없다) */
export function requiredPicks(kind: "main" | "runoff", optionCount: number): number {
  return Math.min(kind === "runoff" ? PICKS_IN_RUNOFF : PICKS_PER_PERSON, optionCount);
}
