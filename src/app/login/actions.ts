"use server";

import { headers } from "next/headers";
import { createAuthClient } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";

export type LoginState = { sent?: boolean; error?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function siteUrl(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function requestLoginLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "이메일 형식을 확인해 주세요." };

  // 등록된 마스터에게만 메일을 보낸다. 등록 여부는 응답으로 알려 주지 않는다(계정 추측 방지).
  const { data: member, error: lookupError } = await db()
    .from("members")
    .select("id")
    .eq("email", email)
    .eq("role", "master")
    .eq("active", true)
    .maybeSingle();

  // DB가 잠들어 있다 깨어나는 중이면(무료 플랜 일시정지 등) 조회가 실패한다. 이때 "보냈어요"라고 하면 안 된다.
  if (lookupError) {
    console.error("member lookup failed:", lookupError.code);
    return { error: "서버가 잠시 준비 중이에요. 30초 뒤에 다시 시도해 주세요." };
  }

  if (member) {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${await siteUrl()}/auth/callback`, shouldCreateUser: true },
    });
    if (error) {
      console.error("signInWithOtp failed:", error.status, error.code);
      return { error: "메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요." };
    }
  }
  return { sent: true };
}
