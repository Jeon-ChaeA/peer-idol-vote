"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markAllRead } from "./actions";

/** 페이지를 열면 알림을 읽음 처리하고 헤더 배지를 갱신한다 */
export function MarkRead({ hasUnread }: { hasUnread: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!hasUnread) return;
    markAllRead().then(() => router.refresh());
  }, [hasUnread, router]);
  return null;
}
