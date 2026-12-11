import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * 데이터 접근 전용 클라이언트 (secret key, RLS 우회).
 * 서버에서만 사용. 모든 테이블은 RLS로 잠겨 있어 이 클라이언트 외에는 접근할 수 없다.
 */
let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
