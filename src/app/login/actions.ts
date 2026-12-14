"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { verifyPassword } from "@/lib/password";
import { createSessionValue, SESSION_COOKIE, SESSION_DAYS } from "@/lib/session";

export type LoginState = { error?: string };

// 같은 서버 인스턴스 안에서의 간단한 연속 실패 제한 (이메일별 10분에 10회)
const attempts = new Map<string, { n: number; until: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILS = 10;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "이메일과 비밀번호를 입력해 주세요." };

  const a = attempts.get(email);
  if (a && a.until > Date.now() && a.n >= MAX_FAILS) {
    return { error: "로그인 시도가 너무 많아요. 10분 뒤에 다시 시도해 주세요." };
  }

  const { data, error } = await db()
    .from("members")
    .select("id, password_hash")
    .eq("email", email)
    .eq("role", "master")
    .eq("active", true)
    .maybeSingle();
  if (error) {
    // DB가 잠들어 있다 깨어나는 중이면(무료 플랜 일시정지 등) 조회가 실패한다
    console.error("member lookup failed:", error.code);
    return { error: "서버가 잠시 준비 중이에요. 30초 뒤에 다시 시도해 주세요." };
  }

  const row = data as { id: string; password_hash: string | null } | null;
  // 계정이 없어도 같은 메시지 (계정 추측 방지)
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    const cur = a && a.until > Date.now() ? a : { n: 0, until: Date.now() + WINDOW_MS };
    attempts.set(email, { n: cur.n + 1, until: cur.until });
    return { error: "이메일 또는 비밀번호가 맞지 않아요." };
  }

  attempts.delete(email);
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionValue(row.id, row.password_hash!), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  redirect("/admin");
}
