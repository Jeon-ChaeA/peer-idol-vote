import Image from "next/image";
import Link from "next/link";
import { getCurrentMaster, getSessionMember } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE, COMPANY } from "@/lib/brand";

function Brand({ href }: { href?: string }) {
  const inner = (
    <>
      <Image src="/logo-seabury.webp" alt={COMPANY} width={88} height={24} priority className="h-6 w-auto" />
      <span className="h-4 w-px bg-white/20" />
      <span className="font-bold tracking-tight">
        {APP_NAME}
        <span className="ml-1.5 hidden font-medium text-coral sm:inline">· {APP_TAGLINE}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="flex items-center gap-3">
      {inner}
    </Link>
  ) : (
    <div className="flex items-center gap-3">{inner}</div>
  );
}

/** 상단바: 모두에게 회사 로고를 보여 주고, 마스터로 로그인했을 때만 관리 메뉴를 붙인다. */
export async function Header() {
  const me = await getCurrentMaster();
  const member = me ? null : await getSessionMember();

  return (
    <header className="sticky top-0 z-10 border-b border-white/5 bg-ink/80 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-4xl items-center gap-6 px-5 text-sm">
        <Brand href={me ? "/admin" : member ? "/me" : undefined} />
        {member && (
          <div className="ml-auto flex items-center gap-4">
            <span className="hidden text-muted sm:inline">{member.name}님</span>
            <form action="/auth/signout" method="post">
              <button className="text-muted hover:text-coral">로그아웃</button>
            </form>
          </div>
        )}
        {me && (
          <>
            <Link href="/admin" className="hidden text-muted hover:text-white sm:inline">
              투표 관리
            </Link>
            <Link href="/admin/members" className="hidden text-muted hover:text-white sm:inline">
              직원·링크
            </Link>
            <div className="ml-auto flex items-center gap-4">
              <span className="hidden text-muted md:inline">{me.name} · 마스터</span>
              <form action="/auth/signout" method="post">
                <button className="text-muted hover:text-coral">로그아웃</button>
              </form>
            </div>
          </>
        )}
      </nav>
    </header>
  );
}
