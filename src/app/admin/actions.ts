"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { assertMaster, AuthError } from "@/lib/auth";
import { hashPassword, PASSWORD_MIN } from "@/lib/password";
import { createSessionValue, SESSION_COOKIE, SESSION_DAYS } from "@/lib/session";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/supabase/admin";
import { countActiveMembers, getOpenRound, getPoll, getStandings, listRounds } from "@/lib/data";

export type ActionResult = { ok?: boolean; error?: string; message?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 마스터 확인 + 에러를 화면용 메시지로 바꾸는 공통 래퍼. fn이 문자열을 주면 에러, {message}면 성공 메시지 */
async function run(fn: () => Promise<string | void | { message: string }>): Promise<ActionResult> {
  try {
    await assertMaster();
    const res = await fn();
    if (typeof res === "string") return { error: res };
    refresh();
    return { ok: true, message: res?.message };
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    console.error(e);
    return { error: "처리하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

// ─────────────────────────────── 직원 관리
export async function addMember(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const name = String(formData.get("name") ?? "").trim();
    const emailRaw = String(formData.get("email") ?? "").trim().toLowerCase();
    const role = formData.get("role") === "master" ? "master" : "member";
    if (!name) return "이름을 입력해 주세요.";
    if (role === "master" && !emailRaw) return "마스터는 로그인용 이메일이 필요해요.";
    if (emailRaw && !EMAIL_RE.test(emailRaw)) return "이메일 형식을 확인해 주세요.";

    const { error } = await db()
      .from("members")
      .insert({ name, email: emailRaw || null, role });
    if (error?.code === "23505") return "이미 등록된 이메일이에요.";
    if (error) throw error;
  });
}

/**
 * 명단 한 번에 등록. 한 줄에 한 명, "이름" 또는 "이름, 이메일"(쉼표·탭 구분).
 * 이미 같은 이름이 있으면 건너뛴다(같은 목록을 두 번 붙여 넣어도 중복되지 않게).
 */
export async function addMembersBulk(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const raw = String(formData.get("roster") ?? "");
    const rows = raw
      .split(/\r?\n/)
      .map((line) => line.split(/[,\t]/).map((c) => c.trim()))
      .filter(([name]) => name);
    if (rows.length === 0) return "이름을 한 줄에 한 명씩 붙여 넣어 주세요.";

    const bad = rows.find(([, email]) => email && !EMAIL_RE.test(email.toLowerCase()));
    if (bad) return `이메일 형식을 확인해 주세요: ${bad[0]}, ${bad[1]}`;

    const { data: existing } = await db().from("members").select("id, name, email");
    const rowsExisting = (existing ?? []) as { id: string; name: string; email: string | null }[];
    const names = new Set(rowsExisting.map((m) => m.name));
    const noEmailByName = new Map(rowsExisting.filter((m) => !m.email).map((m) => [m.name, m.id]));
    const emails = new Set(
      ((existing ?? []) as { email: string | null }[]).map((m) => m.email).filter(Boolean) as string[],
    );

    const toInsert: { name: string; email: string | null }[] = [];
    let skipped = 0;
    const emailUpdates: { id: string; email: string }[] = [];
    for (const [name, emailRaw] of rows) {
      const email = emailRaw ? emailRaw.toLowerCase() : null;
      // 이미 있는 직원인데 이메일이 비어 있으면 이메일만 채운다
      if (names.has(name) && email && !emails.has(email) && noEmailByName.has(name)) {
        emailUpdates.push({ id: noEmailByName.get(name)!, email });
        noEmailByName.delete(name);
        emails.add(email);
        continue;
      }
      if (names.has(name) || (email && emails.has(email))) {
        skipped++;
        continue;
      }
      names.add(name);
      if (email) emails.add(email);
      toInsert.push({ name, email });
    }

    if (toInsert.length > 0) {
      const { error } = await db().from("members").insert(toInsert);
      if (error) throw error;
    }
    for (const u of emailUpdates) {
      const { error } = await db().from("members").update({ email: u.email }).eq("id", u.id);
      if (error) throw error;
    }
    return {
      message:
        `${toInsert.length}명 등록했어요.` +
        (emailUpdates.length ? ` ${emailUpdates.length}명은 이메일을 추가했어요.` : "") +
        (skipped ? ` 이미 있는 ${skipped}명은 건너뛰었어요.` : ""),
    };
  });
}

async function wouldRemoveLastMaster(memberId: string): Promise<boolean> {
  const { data } = await db().from("members").select("id").eq("role", "master").eq("active", true);
  const masters = (data ?? []) as { id: string }[];
  return masters.length <= 1 && masters.some((m) => m.id === memberId);
}

export async function setMemberActive(memberId: string, active: boolean): Promise<ActionResult> {
  return run(async () => {
    if (!active && (await wouldRemoveLastMaster(memberId))) return "마지막 마스터는 비활성화할 수 없어요.";
    const { error } = await db().from("members").update({ active }).eq("id", memberId);
    if (error) throw error;
  });
}

/**
 * 직원 영구 삭제. 이미 투표에 참여했거나 표·롤링페이퍼·순위가 남아 있는 직원은 지울 수 없다
 * (지우면 지난 결과가 깨짐). 그런 직원은 비활성화하거나, 해당 투표를 먼저 삭제해야 한다.
 */
export async function deleteMember(memberId: string): Promise<ActionResult> {
  return run(async () => {
    const me = await assertMaster();
    if (me.id === memberId) return "본인은 삭제할 수 없어요.";
    if (await wouldRemoveLastMaster(memberId)) return "마지막 마스터는 삭제할 수 없어요.";

    const linked = await Promise.all([
      db().from("participations").select("*", { count: "exact", head: true }).eq("member_id", memberId),
      db().from("ballots").select("*", { count: "exact", head: true }).eq("nominee_id", memberId),
      db().from("messages").select("*", { count: "exact", head: true }).eq("recipient_id", memberId),
      db().from("results").select("*", { count: "exact", head: true }).eq("member_id", memberId),
    ]);
    for (const r of linked) if (r.error) throw r.error;
    if (linked.some((r) => (r.count ?? 0) > 0)) {
      return "투표 기록이 남아 있는 직원이라 삭제할 수 없어요. 비활성화하거나, 그 투표를 먼저 삭제해 주세요.";
    }

    const { error } = await db().from("members").delete().eq("id", memberId);
    if (error?.code === "23503") {
      return "투표 기록이 남아 있는 직원이라 삭제할 수 없어요. 비활성화하거나, 그 투표를 먼저 삭제해 주세요.";
    }
    if (error) throw error;
  });
}

export async function setMemberRole(memberId: string, role: "master" | "member"): Promise<ActionResult> {
  return run(async () => {
    if (role === "member" && (await wouldRemoveLastMaster(memberId))) return "마지막 마스터의 권한은 바꿀 수 없어요.";
    if (role === "master") {
      const { data } = await db().from("members").select("email").eq("id", memberId).maybeSingle();
      if (!(data as { email: string | null } | null)?.email) return "이메일이 등록된 직원만 마스터로 바꿀 수 있어요.";
    }
    const { error } = await db().from("members").update({ role }).eq("id", memberId);
    if (error) throw error;
  });
}

/** 마스터 비밀번호 설정·변경. 내 비밀번호를 바꾸면 로그인 쿠키도 새로 발급(다른 기기 로그인은 풀림) */
export async function setMasterPassword(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await assertMaster();
    const memberId = String(formData.get("memberId") ?? "");
    const pw = String(formData.get("password") ?? "");
    const pw2 = String(formData.get("password2") ?? "");
    if (pw.length < PASSWORD_MIN) return `비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요.`;
    if (pw !== pw2) return "두 비밀번호가 달라요.";

    const { data: target } = await db()
      .from("members")
      .select("id, name, role, email")
      .eq("id", memberId)
      .maybeSingle();
    const t = target as { id: string; name: string; role: string; email: string | null } | null;
    if (!t || t.role !== "master") return "마스터에게만 비밀번호를 설정할 수 있어요.";
    if (!t.email) return "로그인용 이메일이 없는 마스터예요.";

    const hash = await hashPassword(pw);
    const { error } = await db().from("members").update({ password_hash: hash }).eq("id", t.id);
    if (error) throw error;

    if (t.id === me.id) {
      (await cookies()).set(SESSION_COOKIE, createSessionValue(me.id, hash), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_DAYS * 24 * 60 * 60,
      });
    }
    return { message: `${t.name}님의 비밀번호를 저장했어요.` };
  });
}

/** 링크가 유출됐을 때: 새 링크를 만들고 기존 링크는 바로 무효화 */
export async function regenerateLink(memberId: string): Promise<ActionResult> {
  return run(async () => {
    const { error } = await db()
      .from("members")
      .update({ vote_token: randomBytes(32).toString("hex") })
      .eq("id", memberId);
    if (error) throw error;
  });
}

// ─────────────────────────────── 투표 진행
export async function createPoll(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const title = String(formData.get("title") ?? "").trim();
    if (!title) return "투표 제목을 입력해 주세요.";
    const { error } = await db().from("polls").insert({ title });
    if (error) throw error;
  });
}

/**
 * 투표 삭제. 라운드·참여 기록·픽·롤링페이퍼·결과·알림이 모두 함께 지워지고 되돌릴 수 없다.
 * 준비 상태가 아니면(데이터가 있으면) 투표 제목을 똑같이 입력해야 지운다.
 */
export async function deletePoll(pollId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  // 지운 뒤 화면을 새로 그리면 "투표를 찾을 수 없어요"가 먼저 떠서, 공통 래퍼(run) 대신 바로 목록으로 보낸다
  try {
    await assertMaster();
    const poll = await getPoll(pollId);
    if (poll) {
      if (poll.status !== "draft") {
        const typed = String(formData.get("confirmTitle") ?? "").trim();
        if (typed !== poll.title.trim()) return { error: "투표 제목을 똑같이 입력해야 삭제할 수 있어요." };
      }
      const { error } = await db().from("polls").delete().eq("id", pollId);
      if (error) throw error;
    }
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    console.error(e);
    return { error: "삭제하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  redirect("/admin");
}

export async function openPoll(pollId: string): Promise<ActionResult> {
  return run(async () => {
    const poll = await getPoll(pollId);
    if (poll?.status !== "draft") return "준비 상태의 투표만 시작할 수 있어요.";
    const eligible = await countActiveMembers();
    if (eligible < 2) return "직원이 2명 이상 등록되어야 투표를 시작할 수 있어요.";

    const { error } = await db()
      .from("rounds")
      .insert({ poll_id: pollId, round_no: 1, kind: "main", eligible_count: eligible });
    if (error) throw error;
    const up = await db().from("polls").update({ status: "voting" }).eq("id", pollId).eq("status", "draft");
    if (up.error) throw up.error;
  });
}

export async function closeCurrentRound(pollId: string): Promise<ActionResult> {
  return run(async () => {
    const round = await getOpenRound(pollId);
    if (!round) return "진행 중인 라운드가 없어요.";
    const { error } = await db().rpc("close_round", { p_round_id: round.id });
    if (error) throw error;
  });
}

export async function startRunoff(pollId: string): Promise<ActionResult> {
  return run(async () => {
    const poll = await getPoll(pollId);
    if (poll?.status !== "closed") return "마감된 투표에서만 결선을 시작할 수 있어요.";
    const standings = await getStandings(poll);
    if (standings.status !== "needs_runoff") return "결선이 필요한 상태가 아니에요.";

    const rounds = await listRounds(pollId);
    const { error } = await db().from("rounds").insert({
      poll_id: pollId,
      round_no: Math.max(...rounds.map((r) => r.round_no)) + 1,
      kind: "runoff",
      candidate_ids: standings.tied,
      eligible_count: await countActiveMembers(),
    });
    if (error) throw error;
    const up = await db().from("polls").update({ status: "voting" }).eq("id", pollId).eq("status", "closed");
    if (up.error) throw up.error;
  });
}

export async function acceptTie(pollId: string): Promise<ActionResult> {
  return run(async () => {
    const { error } = await db()
      .from("polls")
      .update({ tie_accepted: true })
      .eq("id", pollId)
      .eq("status", "closed");
    if (error) throw error;
  });
}

export async function publishResults(pollId: string): Promise<ActionResult> {
  return run(async () => {
    const poll = await getPoll(pollId);
    if (poll?.status !== "closed") return "마감된 투표만 결과를 공유할 수 있어요.";
    const standings = await getStandings(poll);
    if (standings.status === "needs_runoff") return "1등이 동점이에요. 결선투표를 하거나 동점을 확정해 주세요.";
    if (standings.status === "no_votes") return "투표가 한 표도 없어요.";

    // 상태를 먼저 선점해 두 번 전송되는 걸 막는다
    const claim = await db()
      .from("polls")
      .update({ status: "published", published_at: new Date().toISOString() })
      .eq("id", pollId)
      .eq("status", "closed")
      .select("id");
    if (claim.error) throw claim.error;
    if (!claim.data?.length) return "이미 공유된 투표예요.";

    try {
      const placements = standings.placements;
      const r1 = await db()
        .from("results")
        .insert(placements.map((p) => ({ poll_id: pollId, member_id: p.memberId, rank: p.rank })));
      if (r1.error) throw r1.error;
      // 모든 활성 직원에게 "롤링페이퍼 도착" 알림, 1~3등에게는 수상 알림을 추가로
      const { data: everyone } = await db().from("members").select("id").eq("active", true);
      const r2 = await db()
        .from("notifications")
        .insert([
          ...((everyone ?? []) as { id: string }[]).map((m) => ({ member_id: m.id, kind: "paper", poll_id: pollId })),
          ...placements.map((p) => ({ member_id: p.memberId, kind: "award", poll_id: pollId })),
        ]);
      if (r2.error) throw r2.error;
    } catch (e) {
      await db().from("results").delete().eq("poll_id", pollId);
      await db().from("notifications").delete().eq("poll_id", pollId);
      await db().from("polls").update({ status: "closed", published_at: null }).eq("id", pollId);
      throw e;
    }
  });
}
