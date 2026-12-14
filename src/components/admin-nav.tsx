"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, UsersThree } from "@phosphor-icons/react";

const ITEMS = [
  { href: "/admin", label: "투표 관리", Icon: ListChecks, match: (p: string) => p === "/admin" || p.startsWith("/admin/polls") },
  { href: "/admin/members", label: "직원·링크", Icon: UsersThree, match: (p: string) => p.startsWith("/admin/members") },
];

/** 마스터 메뉴. md(768px) 이상은 상단바 안 글자 메뉴, 그 아래는 상단바 밑 탭 두 칸 */
export function AdminNav({ variant }: { variant: "inline" | "tabs" }) {
  const path = usePathname();

  if (variant === "inline") {
    return (
      <div className="hidden items-center gap-1 md:flex">
        {ITEMS.map(({ href, label, match }) => (
          <Link
            key={href}
            href={href}
            aria-current={match(path) ? "page" : undefined}
            className={`rounded-lg px-3 py-2 transition ${match(path) ? "bg-white/5 text-white" : "text-muted hover:text-white"}`}
          >
            {label}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 border-t border-white/5 md:hidden">
      {ITEMS.map(({ href, label, Icon, match }) => {
        const on = match(path);
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center gap-1.5 border-b-2 text-[13px] font-semibold transition xs:text-sm ${
              on ? "border-coral text-white" : "border-transparent text-muted"
            }`}
          >
            <Icon size={16} weight={on ? "fill" : "regular"} />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
