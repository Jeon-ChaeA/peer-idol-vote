"use client";

import { useEffect } from "react";
import { markAllRead } from "./actions";

/** 결과 알림을 본 것으로 처리 (다음 방문부터 NEW 표시가 사라짐) */
export function MarkRead({ token, hasUnread }: { token: string | null; hasUnread: boolean }) {
  useEffect(() => {
    if (hasUnread) markAllRead(token);
  }, [token, hasUnread]);
  return null;
}
