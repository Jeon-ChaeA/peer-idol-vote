"use server";

import { refresh } from "next/cache";
import { assertVoter, AuthError } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { encryptComment } from "@/lib/crypto";
import { PAPER_MAX, PAPER_MIN } from "@/lib/rules";

export type VoteState = { ok?: boolean; error?: string };

const ERRORS: Record<string, string> = {
  ROUND_CLOSED: "이미 마감된 투표예요.",
  NOT_ALLOWED: "투표할 수 없는 링크예요.",
  SELF_VOTE: "자기 자신은 선택할 수 없어요.",
  INVALID_NOMINEE: "선택할 수 없는 동료가 있어요.",
  DUPLICATE_NOMINEE: "같은 동료를 두 번 고를 수 없어요.",
  WRONG_COUNT: "정해진 인원만큼 최애를 골라 주세요.",
  WRONG_MESSAGES: "직원 명단이 바뀌었어요. 새로고침한 뒤 빠진 동료에게도 롤링페이퍼를 써 주세요.",
  ALREADY_VOTED: "이미 참여했어요. 투표는 한 번만 할 수 있어요.",
};

export async function submitVote(token: string | null, _prev: VoteState, formData: FormData): Promise<VoteState> {
  try {
    const me = await assertVoter(token);
    const roundId = String(formData.get("roundId") ?? "");
    const picks = formData.getAll("pick").map(String).filter(Boolean);
    const recipients = formData.getAll("recipientId").map(String);
    const messages = formData.getAll("message").map((m) => String(m).trim());

    if (!roundId || picks.length === 0) return { error: "최애를 골라 주세요." };
    if (new Set(picks).size !== picks.length) return { error: ERRORS.DUPLICATE_NOMINEE };
    if (picks.includes(me.id) || recipients.includes(me.id)) return { error: ERRORS.SELF_VOTE };
    if (recipients.length !== messages.length) return { error: ERRORS.WRONG_MESSAGES };
    if (messages.some((m) => m.length < PAPER_MIN)) return { error: `롤링페이퍼는 한 장에 ${PAPER_MIN}자 이상 써 주세요.` };
    if (messages.some((m) => m.length > PAPER_MAX)) return { error: `롤링페이퍼는 한 장에 ${PAPER_MAX}자까지 쓸 수 있어요.` };

    // 최종 검증(마감·중복·본인·인원·전원 작성 여부)은 DB 함수가 한 트랜잭션 안에서 한다.
    const { error } = await db().rpc("submit_votes", {
      p_round_id: roundId,
      p_voter_id: me.id,
      p_nominee_ids: picks,
      p_recipient_ids: recipients,
      p_message_ciphertexts: messages.map(encryptComment),
    });
    if (error) {
      const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
      // 메시지·선택 내용은 로그에 남기지 않는다
      if (!code) console.error("submit_votes failed:", error.code);
      return { error: code ? ERRORS[code] : "제출하지 못했어요. 잠시 후 다시 시도해 주세요." };
    }

    refresh();
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
}

export async function markAllRead(token: string | null): Promise<void> {
  const me = await assertVoter(token);
  await db()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("member_id", me.id)
    .is("read_at", null);
}
