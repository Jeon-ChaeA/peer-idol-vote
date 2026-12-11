import { NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { countUnread } from "@/lib/data";

export async function GET() {
  const me = await getCurrentMember();
  if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ count: await countUnread(me.id) });
}
