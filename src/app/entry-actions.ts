"use server";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { isMailConfigured, sendCodeMail } from "@/lib/mail";
import { createSessionValue, derivedKey, MEMBER_COOKIE, MEMBER_SESSION_DAYS } from "@/lib/session";

export type EntryState = {
  step?: "email" | "code";
  email?: string;
  error?: string;
  info?: string;
  /** 개발 모드(메일 설정 없음)에서만 화면에 보여 주는 인증번호 */
  devCode?: string;
};

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const codeHash = (memberId: string, code: string) =>
  createHmac("sha256", derivedKey("piv-email-code-v1")).update(`${memberId}:${code}`).digest("base64url");

async function findMember(email: string) {
  const { data, error } = await db()
    .from("members")
    .select("id, name, vote_token")
    .eq("email", email)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error("DB_UNAVAILABLE");
  return data as { id: string; name: string; vote_token: string } | null;
}

/** 1단계: 이메일로 인증번호 보내기. 등록 여부와 상관없이 같은 안내를 한다(계정 추측 방지). */
export async function requestCode(_prev: EntryState, formData: FormData): Promise<EntryState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { step: "email", error: "이메일 형식을 확인해 주세요." };

  const devMode = !isMailConfigured() && process.env.NODE_ENV !== "production";
  if (!isMailConfigured() && !devMode) {
    return { step: "email", email, error: "메일 발송이 아직 설정되지 않았어요. 마스터에게 문의해 주세요." };
  }
  const sentInfo = "등록된 이메일이라면 인증번호를 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.";

  let member;
  try {
    member = await findMember(email);
  } catch {
    return { step: "email", email, error: "서버가 잠시 준비 중이에요. 30초 뒤에 다시 시도해 주세요." };
  }
  if (!member) return { step: "code", email, info: sentInfo };

  // 1분 안에 다시 요청하면 새로 보내지 않는다
  const { data: last } = await db()
    .from("email_codes")
    .select("created_at")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastAt = last ? new Date((last as { created_at: string }).created_at).getTime() : 0;
  if (Date.now() - lastAt < RESEND_GAP_MS) {
    return { step: "code", email, info: "방금 보낸 인증번호를 확인해 주세요. 1분 뒤에 다시 받을 수 있어요." };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db().from("email_codes").delete().eq("member_id", member.id);
  const { error } = await db()
    .from("email_codes")
    .insert({ member_id: member.id, code_hash: codeHash(member.id, code), expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString() });
  if (error) return { step: "email", email, error: "잠시 후 다시 시도해 주세요." };

  if (devMode) {
    return { step: "code", email, info: sentInfo, devCode: code };
  }
  try {
    await sendCodeMail(email, member.name, code);
  } catch (e) {
    console.error("sendCodeMail failed:", (e as Error).message);
    await db().from("email_codes").delete().eq("member_id", member.id);
    return { step: "email", email, error: "메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  return { step: "code", email, info: sentInfo };
}

/** 2단계: 인증번호 확인 → 로그인 쿠키 발급 → 내 화면으로 */
export async function verifyCode(_prev: EntryState, formData: FormData): Promise<EntryState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  const fail = (error: string): EntryState => ({ step: "code", email, error });
  if (code.length !== 6) return fail("6자리 숫자를 입력해 주세요.");

  let member;
  try {
    member = await findMember(email);
  } catch {
    return fail("서버가 잠시 준비 중이에요. 30초 뒤에 다시 시도해 주세요.");
  }
  const wrong = "인증번호가 맞지 않거나 만료되었어요.";
  if (!member) return fail(wrong);

  const { data } = await db()
    .from("email_codes")
    .select("id, code_hash, expires_at, attempts")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = data as { id: string; code_hash: string; expires_at: string; attempts: number } | null;
  if (!row || new Date(row.expires_at).getTime() < Date.now()) return fail(wrong);
  if (row.attempts >= MAX_ATTEMPTS) return fail("여러 번 틀려서 이 인증번호는 막혔어요. 새로 받아 주세요.");

  const expected = Buffer.from(row.code_hash);
  const actual = Buffer.from(codeHash(member.id, code));
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await db().from("email_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    return fail(wrong);
  }

  await db().from("email_codes").delete().eq("member_id", member.id);
  (await cookies()).set(MEMBER_COOKIE, createSessionValue(member.id, member.vote_token, MEMBER_SESSION_DAYS), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MEMBER_SESSION_DAYS * 24 * 60 * 60,
  });
  redirect("/me");
}
