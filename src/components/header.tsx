import Image from "next/image";
import Link from "next/link";
import { SignOut } from "@phosphor-icons/react/ssr";
import { getCurrentMaster, getSessionMember } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE, COMPANY } from "@/lib/brand";
import { AdminNav } from "./admin-nav";

/**
 * 로고 + 서비스 이름. 부제는 공간이 넉넉할 때만:
 * 마스터(메뉴가 같이 있음)는 lg 이상, 그 외는 sm 이상.
 */
function Brand({ href, roomy }: { href?: string; roomy: boolean }) {
  const inner = (
    <>
      <Image
        src="/logo-seabury.webp"
        alt={COMPANY}
        width={88}
        height={24}
        priority
        className="h-5 w-auto shrink-0 xs:h-6"
      />
      <span className="hidden h-4 w-px shrink-0 bg-white/20 min-[340px]:block" />
      <span className="hidden truncate text-[15px] font-bold tracking-tight min-[340px]:inline sm:text-base">
        {APP_NAME}
        <span className={`ml-1.5 hidden font-medium text-coral ${roomy ? "sm:inline" : "lg:inline"}`}>
          · {APP_TAGLINE}
        </span>
      </span>
    </>
  );
  const cls = "flex min-w-0 items-center gap-2.5 xs:gap-3";
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function SignOutButton() {
  return (
    <form action="/auth/signout" method="post">
      <button
        aria-label="로그아웃"
        className="flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-muted transition hover:text-coral ph:px-3"
      >
        <SignOut size={18} />
        <span className="hidden ph:inline">로그아웃</span>
      </button>
    </form>
  );
}

/** 상단바: 모두에게 회사 로고를 보여 주고, 마스터로 로그인했을 때만 관리 메뉴를 붙인다. */
export async function Header() {
  const me = await getCurrentMaster();
  const member = me ? null : await getSessionMember();

  return (
    <header className="sticky top-0 z-20 border-b border-white/5 bg-ink/85 backdrop-blur-md short:static">
      <nav className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4 text-sm xs:px-5 sm:h-16 sm:gap-6 sm:px-6">
        <Brand href={me ? "/admin" : member ? "/me" : undefined} roomy={!me} />
        {me && <AdminNav variant="inline" />}
        {(me || member) && (
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
            <span className="hidden text-muted md:inline">
              {me ? `${me.name} · 마스터` : `${member!.name}님`}
            </span>
            <SignOutButton />
          </div>
        )}
      </nav>
      {me && <AdminNav variant="tabs" />}
    </header>
  );
}
