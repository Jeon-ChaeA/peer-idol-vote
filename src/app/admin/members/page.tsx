import { Suspense } from "react";
import { getCurrentMaster } from "@/lib/auth";
import { listMembers, listMemberTokens } from "@/lib/data";
import { ActionButton } from "@/components/action-button";
import { CopyButton } from "@/components/copy-button";
import { FormWithState } from "@/components/form-with-state";
import { addMember, addMembersBulk, deleteMember, regenerateLink, setMasterPassword, setMemberActive, setMemberRole } from "../actions";
import { MasterGate } from "../master-gate";
import { CaretDown } from "@phosphor-icons/react/ssr";

export default function MembersPage() {
  return (
    <main className="page-wide">
      <p className="eyebrow">MEMBERS</p>
      <h1 className="h1-sm mt-2 mb-5 sm:mb-8">직원·투표 링크</h1>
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
    <div className="space-y-4 sm:space-y-6">
      <section className="card">
        <h2 className="text-base font-bold sm:text-lg">명단 한 번에 등록</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted sm:text-sm">
          엑셀에서 「이름, 회사 이메일」 목록을 복사해 붙여 넣으세요. 한 줄에 한 명이에요. 직원은 이 이메일로 인증번호를 받아 들어와요.
        </p>
        <FormWithState action={addMembersBulk} className="mt-4 flex flex-col gap-3">
          <textarea
            name="roster"
            required
            rows={6}
            placeholder={"김민호\n이서연\n박지훈, jh.park@seaburysolutions.com"}
            className="input resize-y font-mono text-sm leading-relaxed"
          />
          <div>
            <button className="btn-primary w-full sm:w-auto">명단 등록</button>
          </div>
        </FormWithState>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          같은 이름이 이미 있으면 건너뛰고, 그 직원의 이메일이 비어 있으면 이메일만 채워요. 이메일이 없는 직원은 아래 개인 링크로 참여할 수 있어요.
        </p>
      </section>

      <section className="card">
        <h2 className="text-base font-bold sm:text-lg">마스터 비밀번호</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted sm:text-sm">마스터는 이메일과 비밀번호로 로그인해요. 새 마스터를 추가했다면 여기서 비밀번호를 정해 주세요.</p>
        {/* 폰: 한 줄에 하나 → 태블릿: 2칸 → 데스크톱: 한 줄 */}
        <FormWithState action={setMasterPassword} className="mt-4 grid gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-[11rem_1fr_1fr_auto]">
          <select name="memberId" defaultValue={me?.id} className="input sm:col-span-2 lg:col-span-1">
            {members
              .filter((m) => m.role === "master" && m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.id === me?.id ? " (나)" : ""}
                </option>
              ))}
          </select>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="새 비밀번호 (8자 이상)" className="input min-w-0" />
          <input name="password2" type="password" required minLength={8} autoComplete="new-password" placeholder="한 번 더" className="input min-w-0" />
          <button className="btn-primary w-full sm:col-span-2 lg:col-span-1 lg:w-auto">저장</button>
        </FormWithState>
      </section>

      <details className="card group">
        <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-base font-bold sm:text-lg">
          <span>
            한 명씩 등록 <span className="text-[13px] font-normal text-muted sm:text-sm">(마스터 추가할 때)</span>
          </span>
          <CaretDown size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
        </summary>
        <FormWithState action={addMember} className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-[10rem_1fr_8rem_auto] sm:gap-3">
          <input name="name" required placeholder="이름" className="input" />
          <select name="role" defaultValue="member" className="input sm:order-3">
            <option value="member">직원</option>
            <option value="master">마스터</option>
          </select>
          <input name="email" type="email" placeholder="이메일 (마스터만 필수)" className="input col-span-2 min-w-0 sm:order-2 sm:col-span-1" />
          <button className="btn-primary col-span-2 sm:order-4 sm:col-span-1">등록</button>
        </FormWithState>
        <p className="mt-3 text-xs text-muted">마스터는 로그인할 이메일이 필요해요.</p>
      </details>

      <section className="card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold sm:text-lg">
            직원 목록 <span className="ml-1 text-sm font-normal whitespace-nowrap text-muted">활성 {active.length}명</span>
          </h2>
          {active.length > 0 && (
            <CopyButton
              primary
              fill
              className="sm:w-auto"
              label="전체 링크 한 번에 복사"
              lines={active.map((m) => ({ name: m.name, path: linkOf(m.id) }))}
            />
          )}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          링크는 본인 확인 수단이에요. 각자에게 개인 메신저로 보내 주세요. 유출되면 [새 링크]로 바로 바꿀 수 있어요.
        </p>

        {/* 폰: 이름 줄 아래 버튼 2열 → 태블릿(md)부터: 이름 왼쪽, 버튼 오른쪽 한 줄 */}
        <ul className="divider mt-3 sm:mt-4">
          {members.map((m) => (
            <li
              key={m.id}
              className={`flex flex-col gap-3 py-4 md:flex-row md:items-center md:gap-4 ${m.active ? "" : "opacity-45"}`}
            >
              <div className="min-w-0 md:flex-1">
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-semibold">
                  <span>{m.name}</span>
                  {m.id === me?.id && <span className="text-xs font-normal text-muted">(나)</span>}
                  {m.role === "master" && (
                    <span className="badge border border-coral/40 bg-coral/10 text-coral">마스터</span>
                  )}
                  {!m.active && <span className="badge border border-white/15 text-muted">비활성</span>}
                </p>
                {m.email ? (
                  <p className="mt-0.5 truncate text-xs text-muted">{m.email}</p>
                ) : (
                  <p className="mt-0.5 text-xs text-white/30">이메일 없음 · 개인 링크로 참여</p>
                )}
              </div>
              {/* 폰: 2열(버튼 수가 홀수면 마지막 버튼이 한 줄 전체) → md부터: 오른쪽에 한 줄 */}
              <div className="grid grid-cols-2 gap-2 xs:gap-2.5 [&>*:last-child:nth-child(odd)]:col-span-2 md:shrink-0 md:grid-flow-col md:auto-cols-max md:grid-cols-none md:gap-2 md:[&>*:last-child:nth-child(odd)]:col-span-1">
                {m.active && <CopyButton fill path={linkOf(m.id)} />}
                {m.active && (
                  <ActionButton
                    small
                    fill
                    action={regenerateLink.bind(null, m.id)}
                    confirmText={`${m.name}님의 링크를 새로 만들까요? 기존 링크는 바로 쓸 수 없게 돼요.`}
                  >
                    새 링크
                  </ActionButton>
                )}
                <ActionButton
                  small
                  fill
                  action={setMemberRole.bind(null, m.id, m.role === "master" ? "member" : "master")}
                >
                  {m.role === "master" ? "직원으로" : "마스터로"}
                </ActionButton>
                <ActionButton
                  small
                  fill
                  action={setMemberActive.bind(null, m.id, !m.active)}
                  confirmText={m.active ? `${m.name}님을 비활성화할까요? 링크가 막히고 투표 대상에서 빠져요.` : undefined}
                >
                  {m.active ? "비활성화" : "다시 활성화"}
                </ActionButton>
                {m.id !== me?.id && (
                  <ActionButton
                    small
                    fill
                    variant="danger"
                    action={deleteMember.bind(null, m.id)}
                    confirmText={`${m.name}님을 명단에서 영구 삭제할까요? 되돌릴 수 없어요.\n(투표 기록이 남아 있는 직원은 삭제되지 않아요.)`}
                  >
                    삭제
                  </ActionButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
