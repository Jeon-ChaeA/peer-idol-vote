"use server";

import { assertMember } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";

export async function markAllRead(): Promise<void> {
  const me = await assertMember();
  await db()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("member_id", me.id)
    .is("read_at", null);
}
