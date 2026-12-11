"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const POLL_MS = 30_000;

export function NotificationBell({ initialCount }: { initialCount: number }) {
  // 서버가 새 initialCount를 내려 주면(페이지 이동·새로고침) 그 값을 우선한다
  const [polled, setPolled] = useState<{ base: number; count: number } | null>(null);
  const count = polled && polled.base === initialCount ? polled.count : initialCount;

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/notifications/unread", { cache: "no-store" });
        if (res.ok && alive) setPolled({ base: initialCount, count: (await res.json()).count ?? 0 });
      } catch {
        // 네트워크 오류는 다음 주기에 다시 시도
      }
    };
    const id = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [initialCount]);

  return (
    <Link href="/me" className="relative text-lg" aria-label={`알림 ${count}개`}>
      🔔
      {count > 0 && (
        <span className="absolute -top-1 -right-2 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-4 text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
