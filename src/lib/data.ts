import "server-only";
import { io } from "next/cache";
import { db } from "@/lib/supabase/admin";
import { decryptComment, shuffle } from "@/lib/crypto";
import { computeStandings, type RoundTally, type Standings } from "@/lib/ranking";
import type { Member } from "@/lib/auth";

export type PollStatus = "draft" | "voting" | "closed" | "published";
export type Poll = {
  id: string;
  title: string;
  status: PollStatus;
  tie_accepted: boolean;
  created_at: string;
  published_at: string | null;
};
export type Round = {
  id: string;
  poll_id: string;
  round_no: number;
  kind: "main" | "runoff";
  status: "open" | "closed";
  candidate_ids: string[] | null;
  eligible_count: number;
};

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ─────────────────────────────── 직원
export async function listMembers(onlyActive = false): Promise<Member[]> {
  let q = db().from("members").select("id, email, name, role, active").order("name");
  if (onlyActive) q = q.eq("active", true);
  return must(await q) as Member[];
}

/** 마스터 전용: 직원별 개인 투표 링크 토큰 */
export async function listMemberTokens(): Promise<Record<string, string>> {
  const rows = must(await db().from("members").select("id, vote_token")) as { id: string; vote_token: string }[];
  return Object.fromEntries(rows.map((r) => [r.id, r.vote_token]));
}

export async function countActiveMembers(): Promise<number> {
  const res = await db().from("members").select("id", { count: "exact", head: true }).eq("active", true);
  if (res.error) throw new Error(res.error.message);
  return res.count ?? 0;
}

// ─────────────────────────────── 투표·라운드
export async function listPolls(): Promise<Poll[]> {
  return must(await db().from("polls").select("*").order("created_at", { ascending: false })) as Poll[];
}

export async function getPoll(id: string): Promise<Poll | null> {
  return must(await db().from("polls").select("*").eq("id", id).maybeSingle()) as Poll | null;
}

export async function listRounds(pollId: string): Promise<Round[]> {
  return must(
    await db().from("rounds").select("*").eq("poll_id", pollId).order("round_no"),
  ) as Round[];
}

export async function getOpenRound(pollId: string): Promise<Round | null> {
  return must(
    await db().from("rounds").select("*").eq("poll_id", pollId).eq("status", "open").maybeSingle(),
  ) as Round | null;
}

/** 진행 중인 라운드가 있는 투표들 */
export async function listVotingPolls(): Promise<{ poll: Poll; round: Round }[]> {
  const polls = must(await db().from("polls").select("*").eq("status", "voting")) as Poll[];
  const out: { poll: Poll; round: Round }[] = [];
  for (const poll of polls) {
    const round = await getOpenRound(poll.id);
    if (round) out.push({ poll, round });
  }
  return out;
}

export async function hasParticipated(roundId: string, memberId: string): Promise<boolean> {
  const res = await db()
    .from("participations")
    .select("member_id", { count: "exact", head: true })
    .eq("round_id", roundId)
    .eq("member_id", memberId);
  if (res.error) throw new Error(res.error.message);
  return (res.count ?? 0) > 0;
}

/** 참여 인원수만 (누가 했는지는 반환하지 않는다) */
export async function countParticipations(roundId: string): Promise<number> {
  const res = await db()
    .from("participations")
    .select("member_id", { count: "exact", head: true })
    .eq("round_id", roundId);
  if (res.error) throw new Error(res.error.message);
  return res.count ?? 0;
}

// ─────────────────────────────── 집계
async function tallyRound(round: Round): Promise<RoundTally> {
  const rows = must(
    await db().from("ballots").select("nominee_id").eq("round_id", round.id),
  ) as { nominee_id: string }[];
  const votes: Record<string, number> = {};
  for (const r of rows) votes[r.nominee_id] = (votes[r.nominee_id] ?? 0) + 1;
  return { kind: round.kind, candidates: round.candidate_ids, votes };
}

/** 마감된 라운드 기준 현재 순위 상태 */
export async function getStandings(poll: Poll): Promise<Standings> {
  const rounds = (await listRounds(poll.id)).filter((r) => r.status === "closed");
  const tallies = await Promise.all(rounds.map(tallyRound));
  return computeStandings(tallies, poll.tie_accepted);
}

/** 특정 직원이 이 투표에서 받은 롤링페이퍼 — 복호화 후 무작위 순서 */
export async function getMessagesFor(pollId: string, memberId: string): Promise<string[]> {
  await io(); // 무작위 섞기를 요청마다 새로
  const roundIds = (await listRounds(pollId)).map((r) => r.id);
  if (roundIds.length === 0) return [];
  const rows = must(
    await db()
      .from("messages")
      .select("body_ciphertext")
      .in("round_id", roundIds)
      .eq("recipient_id", memberId),
  ) as { body_ciphertext: string }[];
  return shuffle(rows.map((r) => decryptComment(r.body_ciphertext)));
}

// ─────────────────────────────── 결과·알림
/** 결과가 공유된 투표들(최근순)과, 그중 내가 받은 순위(없으면 null) */
export async function listPublishedForMe(memberId: string) {
  const polls = must(
    await db().from("polls").select("*").eq("status", "published").order("published_at", { ascending: false }).limit(5),
  ) as Poll[];
  if (polls.length === 0) return [];
  const results = must(
    await db().from("results").select("poll_id, rank").eq("member_id", memberId).in("poll_id", polls.map((p) => p.id)),
  ) as { poll_id: string; rank: number }[];
  const rankOf = new Map(results.map((r) => [r.poll_id, r.rank]));
  return polls.map((poll) => ({ poll, rank: rankOf.get(poll.id) ?? null }));
}

export type Notification = {
  id: string;
  kind: string;
  poll_id: string | null;
  created_at: string;
  read_at: string | null;
};

export async function listNotifications(memberId: string): Promise<Notification[]> {
  return must(
    await db()
      .from("notifications")
      .select("id, kind, poll_id, created_at, read_at")
      .eq("member_id", memberId)
      .order("created_at", { ascending: false })
      .limit(50),
  ) as Notification[];
}
