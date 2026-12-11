import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient } from "@/lib/supabase/server";

// 로그인 메일의 링크가 돌아오는 곳: 일회용 코드를 세션으로 교환
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const home = new URL("/", request.url);
  const fail = new URL("/login?error=link", request.url);

  if (!code) return NextResponse.redirect(fail);

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(error ? fail : home);
}
