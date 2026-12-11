import Link from "next/link";
import { getCurrentMaster } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { Star } from "@phosphor-icons/react/ssr";

/** 마스터로 로그인했을 때만 보이는 상단바. 직원 링크 페이지에는 나타나지 않는다. */
export async function Header() {
  const me = await getCurrentMaster();
  if (!me) return null;

  return (
    <header className="sticky top-0 z-10 border-b border-white/5 bg-ink/80 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-4xl items-center gap-6 px-5 text-sm">
        <Link href="/admin" className="flex items-center gap-2 font-extrabold tracking-tight">
          <Star size={18} weight="fill" className="text-coral" /> {APP_NAME}
        </Link>
        <Link href="/admin" className="text-muted hover:text-white">
          투표 관리
        </Link>
        <Link href="/admin/members" className="text-muted hover:text-white">
          직원·링크
        </Link>
        <div className="ml-auto flex items-center gap-4">
          <span className="hidden text-muted sm:inline">{me.name} · 마스터</span>
          <form action="/auth/signout" method="post">
            <button className="text-muted hover:text-coral">로그아웃</button>
          </form>
        </div>
      </nav>
    </header>
  );
}
