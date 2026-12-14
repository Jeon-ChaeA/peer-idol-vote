import { NextResponse, type NextRequest } from "next/server";

// 마스터 로그인 쿠키가 없으면 /login으로. (서명·권한 검증은 각 페이지와 Server Action에서 다시 한다)
// 직원 개인 링크(/v/...)는 로그인 없이 열린다.

// 직원 입구(/)와 직원 화면(/me)도 공개 경로 — /me는 페이지에서 직원 로그인 쿠키를 확인한다
const PUBLIC_PATHS = ["/login", "/auth/", "/v/", "/me"];
const SESSION_COOKIE = "piv_master";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isPublic = path === "/" || PUBLIC_PATHS.some((p) => path === p || path.startsWith(p));
  if (isPublic || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
