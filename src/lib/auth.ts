import "server-only";
import { cache } from "react";
import { createAuthClient } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";

export type Member = {
  id: string;
  email: string;
  name: string;
  role: "master" | "member";
  active: boolean;
};

/** 로그인한 사람의 직원 정보. 미로그인·미등록·비활성이면 null. 요청당 1회만 조회. */
export const getCurrentMember = cache(async (): Promise<Member | null> => {
  const auth = await createAuthClient();
  const { data } = await auth.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) return null;

  const { data: member } = await db()
    .from("members")
    .select("id, email, name, role, active")
    .eq("email", email)
    .eq("active", true)
    .maybeSingle();
  return (member as Member | null) ?? null;
});

export class AuthError extends Error {}

/** Server Action·Route Handler 안에서 매번 다시 확인 */
export async function assertMember(): Promise<Member> {
  const m = await getCurrentMember();
  if (!m) throw new AuthError("로그인이 필요해요.");
  return m;
}

export async function assertMaster(): Promise<Member> {
  const m = await assertMember();
  if (m.role !== "master") throw new AuthError("마스터만 할 수 있어요.");
  return m;
}
