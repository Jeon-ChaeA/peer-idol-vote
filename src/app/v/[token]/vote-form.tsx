"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, LockSimple, Heart, NotePencil } from "@phosphor-icons/react";
import { PAPER_MAX, PAPER_MIN } from "@/lib/rules";
import { submitVote, type VoteState } from "./actions";

type Option = { id: string; name: string };

type Draft = { messages: Record<string, string>; picks: string[] };

/**
 * 1라운드: ① 본인을 뺀 모든 동료에게 롤링페이퍼 → ② 최애 N명 선택 → 한 번에 제출
 * 결선: 후보 중 1명만 선택
 * 작성 중인 내용은 이 브라우저에 임시 저장된다(제출하면 지움).
 */
export function VoteForm({
  token,
  memberId,
  roundId,
  kind,
  colleagues,
  candidates,
  picks,
}: {
  /** 개인 링크로 들어왔으면 토큰, 이메일 로그인이면 null */
  token: string | null;
  memberId: string;
  roundId: string;
  kind: "main" | "runoff";
  /** 롤링페이퍼를 쓸 동료 (본인 제외 활성 직원 전원). 결선이면 빈 배열 */
  colleagues: Option[];
  /** 픽할 수 있는 후보 (본인 제외) */
  candidates: Option[];
  picks: number;
}) {
  const [state, action, pending] = useActionState<VoteState, FormData>(submitVote.bind(null, token), {});
  const storageKey = `piv:${memberId.slice(0, 8)}:${roundId}`;
  const hasPaper = kind === "main" && colleagues.length > 0;

  const [step, setStep] = useState<"paper" | "pick">(hasPaper ? "paper" : "pick");
  const formRef = useRef<HTMLFormElement>(null);
  // 단계를 바꾸면 폼 맨 위(단계 표시)로 부드럽게 이동. 상단바 높이만큼은 scroll-mt로 띄운다
  const goTo = (next: "paper" | "pick") => {
    setStep(next);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const [draft, setDraft] = useState<Draft>(() => {
    const empty: Draft = { messages: {}, picks: [] };
    if (typeof window === "undefined") return empty;
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null") as Draft | null;
      return saved ?? empty;
    } catch {
      return empty;
    }
  });

  useEffect(() => {
    try {
      if (state.ok) window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // 저장소를 못 쓰는 환경이면 임시 저장 없이 진행
    }
  }, [draft, state.ok, storageKey]);

  const written = useMemo(
    () => colleagues.filter((c) => (draft.messages[c.id] ?? "").trim().length >= PAPER_MIN).length,
    [colleagues, draft.messages],
  );
  const paperDone = !hasPaper || written === colleagues.length;
  const validPicks = draft.picks.filter((id) => candidates.some((c) => c.id === id));

  if (state.ok) {
    return (
      <div className="notice-done">
        <CheckCircle size={36} weight="fill" className="mx-auto mb-2 text-sky" />
        <p className="text-lg font-bold text-white">참여 완료!</p>
        <p className="mt-1 text-sm text-soft">마음을 전해 줘서 고마워요. 결과가 공유되면 {token ? "이 링크에서" : "여기서"} 확인할 수 있어요.</p>
      </div>
    );
  }

  const togglePick = (id: string) =>
    setDraft((d) => {
      const cur = d.picks.filter((p) => candidates.some((c) => c.id === p));
      if (cur.includes(id)) return { ...d, picks: cur.filter((p) => p !== id) };
      if (cur.length >= picks) return d;
      return { ...d, picks: [...cur, id] };
    });

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(e) => {
        if (!confirm("제출한 뒤에는 수정할 수 없어요. 제출할까요?")) e.preventDefault();
      }}
      className="scroll-mt-32 space-y-4 sm:scroll-mt-24 sm:space-y-6"
    >
      <input type="hidden" name="roundId" value={roundId} />
      {/* 두 단계 모두의 값을 숨은 필드로 함께 보낸다 */}
      {hasPaper &&
        colleagues.map((c) => (
          <span key={c.id} hidden>
            <input type="hidden" name="recipientId" value={c.id} />
            <input type="hidden" name="message" value={draft.messages[c.id] ?? ""} />
          </span>
        ))}
      {validPicks.map((id) => (
        <input key={id} type="hidden" name="pick" value={id} />
      ))}

      {hasPaper && (
        <div className="space-y-2.5">
          <ol className="grid grid-cols-2 gap-2">
            {(
              [
                { key: "paper", no: 1, label: "롤링페이퍼", meta: `${written}/${colleagues.length}` },
                { key: "pick", no: 2, label: `최애 ${picks}픽`, meta: `${validPicks.length}/${picks}` },
              ] as const
            ).map((s) => {
              const on = step === s.key;
              const canGo = s.key === "paper" || paperDone;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    disabled={!canGo}
                    onClick={() => goTo(s.key)}
                    aria-current={on ? "step" : undefined}
                    className={`flex w-full flex-col items-start rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed ${
                      on ? "border-coral/60 bg-coral/5" : "border-white/10 hover:border-white/25"
                    }`}
                  >
                    <span className={`text-[10px] font-bold tracking-[0.16em] ${on ? "text-coral" : "text-muted"}`}>
                      STEP {s.no}
                    </span>
                    <span className="flex w-full items-baseline justify-between gap-2">
                      <span className={`truncate text-[13px] font-bold xs:text-sm ${on ? "text-white" : "text-soft"}`}>
                        {s.label}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted xs:text-xs">{s.meta}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {step === "paper" && (
            <div className="h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <div
                className="h-full rounded-full bg-coral transition-[width] duration-300"
                style={{ width: `${(written / Math.max(1, colleagues.length)) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      {step === "paper" && hasPaper && (
        <div className="space-y-3 sm:space-y-4">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-soft">
            <NotePencil size={18} className="mt-0.5 shrink-0 text-coral" />
            함께 일하는 모든 동료에게 한마디씩 남겨 주세요. 결과가 공유되면 각자 자기에게 온 글만 볼 수 있어요.
          </p>
          {/* 태블릿·데스크톱(동료가 많을 때 한눈에)은 두 줄, 폰은 한 줄 */}
          <div className="grid gap-2.5 sm:gap-3 lg:grid-cols-2">
            {colleagues.map((c) => {
              const v = draft.messages[c.id] ?? "";
              const ok = v.trim().length >= PAPER_MIN;
              return (
                <label
                  key={c.id}
                  className={`block rounded-xl border p-3 transition xs:p-3.5 sm:p-4 ${
                    ok ? "border-sky/25 bg-navy/10" : "border-white/10 bg-white/[0.02]"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-bold">
                    <span className="truncate">To. {c.name}</span>
                    {ok ? (
                      <CheckCircle size={18} weight="fill" className="shrink-0 text-sky" />
                    ) : (
                      <span className="shrink-0 font-mono text-[11px] font-normal text-white/35">
                        {v.trim().length}/{PAPER_MIN}+
                      </span>
                    )}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={PAPER_MAX}
                    value={v}
                    onChange={(e) => setDraft((d) => ({ ...d, messages: { ...d.messages, [c.id]: e.target.value } }))}
                    placeholder={`${c.name}님에게 전하고 싶은 말`}
                    enterKeyHint="next"
                    className="input mt-2 resize-y leading-relaxed"
                  />
                </label>
              );
            })}
          </div>

          <div className="action-bar">
            <button type="button" disabled={!paperDone} onClick={() => goTo("pick")} className="btn-primary w-full">
              {paperDone ? (
                <>
                  다음: 최애 {picks}픽 고르기 <ArrowRight size={16} weight="bold" />
                </>
              ) : (
                <span>
                  {colleagues.length - written}명 남았어요
                  <span className="hidden font-medium opacity-80 xs:inline"> · 한 장에 {PAPER_MIN}자 이상</span>
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {step === "pick" && (
        <div className="space-y-3 sm:space-y-4">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-soft">
            <Heart size={18} weight="fill" className="mt-0.5 shrink-0 text-coral" />
            {kind === "runoff"
              ? "1등이 동점이라 결선을 진행해요. 후보 중 한 명을 골라 주세요."
              : `나의 최애 동료 ${picks}명을 골라 주세요. 순서와 상관없이 모두 같은 1표예요.`}
          </p>
          {/* 이름 버튼: 초소형 폰 2칸 → 큰 폰 3칸 → 태블릿 4칸 */}
          <div className="grid grid-cols-2 gap-2 ph:grid-cols-3 md:grid-cols-4">
            {candidates.map((c) => {
              const on = validPicks.includes(c.id);
              const full = !on && validPicks.length >= picks;
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={full}
                  onClick={() => togglePick(c.id)}
                  aria-pressed={on}
                  className={`flex min-h-12 items-center justify-between gap-1.5 rounded-[10px] border px-3 py-2.5 text-left text-sm font-semibold transition active:scale-[0.97] xs:px-3.5 ${
                    on
                      ? "border-coral bg-coral/15 text-white shadow-[0_0_14px_rgb(238_118_94/0.25)]"
                      : "border-white/10 bg-white/[0.03] text-soft hover:border-white/30 disabled:opacity-35"
                  }`}
                >
                  <span className="truncate">{c.name}</span>
                  {on && <Heart size={16} weight="fill" className="shrink-0 text-coral" />}
                </button>
              );
            })}
          </div>

          <p className="flex gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3.5 py-3 text-xs leading-relaxed text-muted sm:px-4">
            <LockSimple size={16} weight="fill" className="mt-0.5 shrink-0 text-sky" />
            <span>
              {hasPaper
                ? "누가 누구를 뽑았는지, 누가 어떤 글을 썼는지는 마스터를 포함해 아무도 볼 수 없어요. 글 내용으로 내가 드러나지 않게 써 주세요."
                : "누가 누구를 뽑았는지는 마스터를 포함해 아무도 볼 수 없어요."}
            </span>
          </p>

          <div className="action-bar space-y-2">
            {state.error && <p className="text-sm text-coral">{state.error}</p>}
            <p className="text-right text-xs text-muted sm:hidden">
              {validPicks.length} / {picks}명 선택
            </p>
            <div className="flex gap-2 sm:gap-3">
              {hasPaper && (
                <button type="button" onClick={() => goTo("paper")} className="btn-secondary shrink-0 px-4">
                  <ArrowLeft size={16} weight="bold" />
                  <span className="hidden xs:inline">롤링페이퍼</span>
                </button>
              )}
              <button
                type="submit"
                disabled={pending || !paperDone || validPicks.length !== picks}
                className="btn-primary flex-1"
              >
                {pending ? (
                  "제출하는 중…"
                ) : (
                  <>
                    제출하기 <ArrowRight size={16} weight="bold" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
