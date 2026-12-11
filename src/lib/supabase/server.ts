import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** 로그인 세션 전용 클라이언트 (publishable key). 데이터 조회에는 쓰지 않는다. */
export async function createAuthClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Component에서 호출되면 쿠키를 쓸 수 없다. 세션 갱신은 proxy.ts가 담당.
        }
      },
    },
  });
}
