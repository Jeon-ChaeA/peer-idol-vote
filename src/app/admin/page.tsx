import Link from "next/link";
import { Suspense } from "react";
import { listPolls } from "@/lib/data";
import { FormWithState } from "@/components/form-with-state";
import { createPoll } from "./actions";
import { MasterGate } from "./master-gate";
import { StatusBadge } from "./status-badge";

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">관리</h1>
        <Link href="/admin/members" className="btn-secondary">
          직원 관리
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
    <div className="space-y-6">
      <section className="card">
        <h2 className="mb-3 font-semibold">새 투표 만들기</h2>
        <FormWithState action={createPoll} className="flex flex-wrap gap-2">
          <input name="title" required placeholder="예: 2026 동료들의 우상" className="input flex-1" />
          <button className="btn-primary">만들기</button>
        </FormWithState>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">투표 목록</h2>
        {polls.length === 0 ? (
          <p className="text-sm text-muted">아직 만든 투표가 없어요.</p>
        ) : (
          <ul className="divide-y divide-line">
            {polls.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/polls/${p.id}`} className="flex items-center justify-between py-3 hover:text-brand">
                  <span className="font-medium">{p.title}</span>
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
