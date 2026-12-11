import Link from "next/link";
import { Suspense } from "react";
import { getCurrentMember } from "@/lib/auth";
import { listMembers } from "@/lib/data";
import { ActionButton } from "@/components/action-button";
import { FormWithState } from "@/components/form-with-state";
import { addMember, setMemberActive, setMemberRole } from "../actions";
import { MasterGate } from "../master-gate";

export default function MembersPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <Link href="/admin" className="text-sm text-muted hover:text-brand">
        ← 관리
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-bold">직원 관리</h1>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <MasterGate>
          <Members />
        </MasterGate>
      </Suspense>
    </main>
  );
}

async function Members() {
  const [members, me] = await Promise.all([listMembers(), getCurrentMember()]);
  const activeCount = members.filter((m) => m.active).length;

  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="mb-3 font-semibold">직원 등록</h2>
        <FormWithState action={addMember} className="flex flex-wrap gap-2">
          <input name="name" required placeholder="이름" className="input w-32" />
          <input name="email" type="email" required placeholder="회사 이메일" className="input flex-1" />
          <select name="role" defaultValue="member" className="input w-28">
            <option value="member">직원</option>
            <option value="master">마스터</option>
          </select>
          <button className="btn-primary">등록</button>
        </FormWithState>
        <p className="mt-2 text-xs text-muted">등록된 이메일만 로그인할 수 있어요.</p>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">
          직원 목록 <span className="text-sm font-normal text-muted">활성 {activeCount}명</span>
        </h2>
        <ul className="divide-y divide-line text-sm">
          {members.map((m) => (
            <li key={m.id} className={`flex flex-wrap items-center gap-3 py-3 ${m.active ? "" : "opacity-50"}`}>
              <span className="w-24 font-medium">
                {m.name}
                {m.id === me?.id && <span className="ml-1 text-xs text-muted">(나)</span>}
              </span>
              <span className="flex-1 text-muted">{m.email}</span>
              {m.role === "master" && <span className="badge bg-brand-soft text-brand">마스터</span>}
              <ActionButton action={setMemberRole.bind(null, m.id, m.role === "master" ? "member" : "master")}>
                {m.role === "master" ? "직원으로" : "마스터로"}
              </ActionButton>
              <ActionButton
                action={setMemberActive.bind(null, m.id, !m.active)}
                confirmText={m.active ? `${m.name}님을 비활성화할까요? 로그인과 투표 대상에서 빠져요.` : undefined}
              >
                {m.active ? "비활성화" : "다시 활성화"}
              </ActionButton>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
