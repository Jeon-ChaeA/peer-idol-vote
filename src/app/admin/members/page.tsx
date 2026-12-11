import { Suspense } from "react";
import { getCurrentMaster } from "@/lib/auth";
import { listMembers, listMemberTokens } from "@/lib/data";
import { ActionButton } from "@/components/action-button";
import { CopyButton } from "@/components/copy-button";
import { FormWithState } from "@/components/form-with-state";
import { addMember, regenerateLink, setMemberActive, setMemberRole } from "../actions";
import { MasterGate } from "../master-gate";

export default function MembersPage() {
  return (
    <main className="page-wide">
      <p className="eyebrow">MEMBERS</p>
      <h1 className="mt-2 mb-8 text-3xl font-extrabold tracking-tight">직원·투표 링크</h1>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <MasterGate>
          <Members />
        </MasterGate>
      </Suspense>
    </main>
  );
}

async function Members() {
  const [members, tokens, me] = await Promise.all([listMembers(), listMemberTokens(), getCurrentMaster()]);
  const active = members.filter((m) => m.active);
  const linkOf = (id: string) => `/v/${tokens[id]}`;

  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="text-lg font-bold">직원 등록</h2>
        <FormWithState action={addMember} className="mt-4 flex flex-wrap gap-3">
          <input name="name" required placeholder="이름" className="input w-32 sm:w-40" />
          <input name="email" type="email" placeholder="이메일 (마스터만 필수)" className="input min-w-0 flex-1" />
          <select name="role" defaultValue="member" className="input w-28">
            <option value="member">직원</option>
            <option value="master">마스터</option>
          </select>
          <button className="btn-primary">등록</button>
        </FormWithState>
        <p className="mt-3 text-xs text-muted">
          직원은 이름만 있으면 돼요. 등록하면 개인 투표 링크가 자동으로 만들어져요.
        </p>
      </section>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">
            직원 목록 <span className="ml-1 text-sm font-normal text-muted">활성 {active.length}명</span>
          </h2>
          {active.length > 0 && (
            <CopyButton
              primary
              label="전체 링크 한 번에 복사"
              lines={active.map((m) => ({ name: m.name, path: linkOf(m.id) }))}
            />
          )}
        </div>
        <p className="mt-2 text-xs text-muted">
          링크는 본인 확인 수단이에요. 각자에게 개인 메신저로 보내 주세요. 유출되면 [새 링크]로 바로 바꿀 수 있어요.
        </p>

        <ul className="divider mt-4">
          {members.map((m) => (
            <li key={m.id} className={`flex flex-wrap items-center gap-3 py-4 ${m.active ? "" : "opacity-40"}`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {m.name}
                  {m.id === me?.id && <span className="ml-1 text-xs text-muted">(나)</span>}
                  {m.role === "master" && (
                    <span className="badge ml-2 border border-coral/40 bg-coral/10 text-coral">마스터</span>
                  )}
                </p>
                {m.email && <p className="truncate text-xs text-muted">{m.email}</p>}
              </div>
              {m.active && <CopyButton path={linkOf(m.id)} />}
              {m.active && (
                <ActionButton
                  small
                  action={regenerateLink.bind(null, m.id)}
                  confirmText={`${m.name}님의 링크를 새로 만들까요? 기존 링크는 바로 쓸 수 없게 돼요.`}
                >
                  새 링크
                </ActionButton>
              )}
              <ActionButton small action={setMemberRole.bind(null, m.id, m.role === "master" ? "member" : "master")}>
                {m.role === "master" ? "직원으로" : "마스터로"}
              </ActionButton>
              <ActionButton
                small
                action={setMemberActive.bind(null, m.id, !m.active)}
                confirmText={m.active ? `${m.name}님을 비활성화할까요? 링크가 막히고 투표 대상에서 빠져요.` : undefined}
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
