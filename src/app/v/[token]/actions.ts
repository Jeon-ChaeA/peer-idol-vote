"use server";

import { refresh } from "next/cache";
import { assertToken, AuthError } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { encryptComment } from "@/lib/crypto";

export type VoteState = { ok?: boolean; error?: string };

const COMMENT_MIN = 10;
const COMMENT_MAX = 500;

const ERRORS: Record<string, string> = {
  ROUND_CLOSED: "이미 마감된 투표예요.",
  NOT_ALLOWED: "투표할 수 없는 링크예요.",
  SELF_VOTE: "자기 자신은 선택할 수 없어요.",
  INVALID_NOMINEE: "선택할 수 없는 동료예요.",
  ALREADY_VOTED: "이미 투표했어요. 투표는 한 번만 할 수 있어요.",
};

export async function submitVote(token: string, _prev: VoteState, formData: FormData): Promise<VoteState> {
  try {
    const me = await assertToken(token);
    const roundId = String(formData.get("roundId") ?? "");
    const nomineeId = String(formData.get("nomineeId") ?? "");
    const comment = String(formData.get("comment") ?? "").trim();

    if (!roundId || !nomineeId) return { error: "동료를 선택해 주세요." };
    if (nomineeId === me.id) return { error: ERRORS.SELF_VOTE };
    if (comment.length < COMMENT_MIN) return { error: `이유를 ${COMMENT_MIN}자 이상 써 주세요.` };
    if (comment.length > COMMENT_MAX) return { error: `이유는 ${COMMENT_MAX}자까지 쓸 수 있어요.` };

    // 최종 검증(마감·중복·본인·후보 여부)은 DB 함수가 한 트랜잭션 안에서 한다.
    const { error } = await db().rpc("submit_vote", {
      p_round_id: roundId,
      p_voter_id: me.id,
      p_nominee_id: nomineeId,
      p_comment_ciphertext: encryptComment(comment),
    });
    if (error) {
      const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
      // 코멘트·선택 내용은 로그에 남기지 않는다
      if (!code) console.error("submit_vote failed:", error.code);
      return { error: code ? ERRORS[code] : "제출하지 못했어요. 잠시 후 다시 시도해 주세요." };
    }

    refresh();
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
}

export async function markAllRead(token: string): Promise<void> {
  const me = await assertToken(token);
  await db()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("member_id", me.id)
    .is("read_at", null);
}
