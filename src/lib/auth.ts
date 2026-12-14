import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { passwordVersion, readSessionValue, SESSION_COOKIE } from "@/lib/session";
import { db } from "@/lib/supabase/admin";

export type Member = {
  id: string;
  email: string | null;
  name: string;
  role: "master" | "member";
  active: boolean;
};

const MEMBER_COLS = "id, email, name, role, active";

/** 비밀번호로 로그인한 마스터. 마스터가 아니거나 미로그인·비밀번호 변경 후면 null. 요청당 1회만 조회. */
export const getCurrentMaster = cache(async (): Promise<Member | null> => {
  const store = await cookies();
  const session = readSessionValue(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;

  const { data } = await db()
    .from("members")
    .select(`${MEMBER_COLS}, password_hash`)
    .eq("id", session.mid)
    .eq("role", "master")
    .eq("active", true)
    .maybeSingle();
  const row = data as (Member & { password_hash: string | null }) | null;
  if (!row?.password_hash || passwordVersion(row.password_hash) !== session.pv) return null;
  const { password_hash: _omit, ...member } = row;
  void _omit;
  return member;
});

const TOKEN_RE = /^[a-f0-9]{64}$/;

/** 개인 투표 링크의 토큰으로 직원 확인. 형식이 틀리거나 비활성이면 null. */
export const getMemberByToken = cache(async (token: string): Promise<Member | null> => {
  if (!TOKEN_RE.test(token)) return null;
  const { data } = await db()
    .from("members")
    .select(MEMBER_COLS)
    .eq("vote_token", token)
    .eq("active", true)
    .maybeSingle();
  return (data as Member | null) ?? null;
});

export class AuthError extends Error {}

/** Server Action 안에서 매번 다시 확인 */
export async function assertMaster(): Promise<Member> {
  const m = await getCurrentMaster();
  if (!m) throw new AuthError("마스터만 할 수 있어요. 다시 로그인해 주세요.");
  return m;
}

export async function assertToken(token: string): Promise<Member> {
  const m = await getMemberByToken(token);
  if (!m) throw new AuthError("링크가 올바르지 않거나 만료되었어요. 마스터에게 새 링크를 요청해 주세요.");
  return m;
}
