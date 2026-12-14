import { NextResponse, type NextRequest } from "next/server";
import { MEMBER_COOKIE, SESSION_COOKIE } from "@/lib/session";

export async function POST(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/", request.url), { status: 303 });
  res.cookies.delete(SESSION_COOKIE);
  res.cookies.delete(MEMBER_COOKIE);
  return res;
}
