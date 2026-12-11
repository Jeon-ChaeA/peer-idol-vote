import Link from "next/link";
import { getCurrentMember } from "@/lib/auth";
import { countUnread } from "@/lib/data";
import { NotificationBell } from "./notification-bell";

export async function Header() {
  const me = await getCurrentMember();
  if (!me) return null;
  const unread = await countUnread(me.id);

  return (
    <header className="border-b border-line bg-white">
      <nav className="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 text-sm">
        <Link href="/" className="font-bold text-brand">
          동료들의 우상 ✨
        </Link>
        <Link href="/vote" className="hover:text-brand">
          투표하기
        </Link>
        <Link href="/me" className="hover:text-brand">
          내 결과
        </Link>
        {me.role === "master" && (
          <Link href="/admin" className="hover:text-brand">
            관리
          </Link>
        )}
        <div className="ml-auto flex items-center gap-3">
          <NotificationBell initialCount={unread} />
          <span className="hidden text-muted sm:inline">{me.name}님</span>
          <form action="/auth/signout" method="post">
            <button className="text-muted hover:text-brand">로그아웃</button>
          </form>
        </div>
      </nav>
    </header>
  );
}
