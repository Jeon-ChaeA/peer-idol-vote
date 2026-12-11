import "server-only";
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

/** 특정 직원이 이 투표(모든 라운드)에서 받은 코멘트 — 복호화 후 무작위 순서 */
export async function getCommentsFor(pollId: string, memberId: string): Promise<string[]> {
  const roundIds = (await listRounds(pollId)).map((r) => r.id);
  if (roundIds.length === 0) return [];
  const rows = must(
    await db()
      .from("ballots")
      .select("comment_ciphertext")
      .in("round_id", roundIds)
      .eq("nominee_id", memberId),
  ) as { comment_ciphertext: string }[];
  return shuffle(rows.map((r) => decryptComment(r.comment_ciphertext)));
}

// ─────────────────────────────── 결과·알림
export async function listMyAwards(memberId: string) {
  const rows = must(
    await db()
      .from("results")
      .select("rank, poll_id, polls!inner(id, title, status, published_at)")
      .eq("member_id", memberId)
      .eq("polls.status", "published"),
  ) as unknown as { rank: number; poll_id: string; polls: Pick<Poll, "id" | "title" | "published_at"> }[];
  return rows.sort((a, b) => (b.polls.published_at ?? "").localeCompare(a.polls.published_at ?? ""));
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

export async function countUnread(memberId: string): Promise<number> {
  const res = await db()
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("member_id", memberId)
    .is("read_at", null);
  if (res.error) throw new Error(res.error.message);
  return res.count ?? 0;
}
