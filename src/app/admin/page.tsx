import Link from "next/link";
import { Suspense } from "react";
import { listPolls } from "@/lib/data";
import { FormWithState } from "@/components/form-with-state";
import { createPoll } from "./actions";
import { MasterGate } from "./master-gate";
import { StatusBadge } from "./status-badge";
import { ArrowRight } from "@phosphor-icons/react/ssr";

export default function AdminPage() {
  return (
    <main className="page-wide">
      <p className="eyebrow">ADMIN</p>
      <div className="mt-2 mb-5 flex items-end justify-between gap-4 sm:mb-8">
        <h1 className="h1-sm">투표 관리</h1>
        {/* 폰·태블릿은 상단 탭으로 이동하므로 데스크톱에서만 */}
        <Link href="/admin/members" className="btn-secondary hidden md:inline-flex">
          직원·투표 링크 <ArrowRight size={16} weight="bold" />
        </Link>
      </div>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <MasterGate>
          <Polls />
        </MasterGate>
      </Suspense>
    </main>
  );
}

async function Polls() {
  const polls = await listPolls();
  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="card">
        <h2 className="text-base font-bold sm:text-lg">새 투표 만들기</h2>
        <FormWithState action={createPoll} className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:gap-3">
          <input name="title" required placeholder="예: 2026 Thank-you Note" className="input min-w-0 flex-1" />
          <button className="btn-primary sm:shrink-0">만들기</button>
        </FormWithState>
      </section>

      <section className="card">
        <h2 className="text-base font-bold sm:text-lg">투표 목록</h2>
        {polls.length === 0 ? (
          <p className="mt-4 text-sm text-muted">아직 만든 투표가 없어요.</p>
        ) : (
          <ul className="divider mt-2">
            {polls.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/admin/polls/${p.id}`}
                  className="flex min-h-14 items-center justify-between gap-3 py-3.5 transition hover:text-coral sm:py-4"
                >
                  <span className="min-w-0 font-semibold">{p.title}</span>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
