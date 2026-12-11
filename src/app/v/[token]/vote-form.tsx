"use client";

import { useActionState, useState } from "react";
import { ArrowRight, CheckCircle, LockSimple } from "@phosphor-icons/react";
import { COMMENT_MAX, COMMENT_MIN } from "@/lib/rules";
import { submitVote, type VoteState } from "./actions";

type Option = { id: string; name: string };

export function VoteForm({
  token,
  roundId,
  options,
  picks,
}: {
  token: string;
  roundId: string;
  options: Option[];
  /** 뽑아야 하는 인원 */
  picks: number;
}) {
  const [state, action, pending] = useActionState<VoteState, FormData>(submitVote.bind(null, token), {});
  const [chosen, setChosen] = useState<string[]>(() => Array(picks).fill(""));
  const [comments, setComments] = useState<string[]>(() => Array(picks).fill(""));

  if (state.ok) {
    return (
      <div className="notice-done">
        <CheckCircle size={36} weight="fill" className="mx-auto mb-2 text-sky" />
        <p className="text-lg font-bold text-white">투표 완료!</p>
        <p className="mt-1 text-sm text-soft">소중한 표 고마워요. 결과 발표를 기다려 주세요.</p>
      </div>
    );
  }

  const set = (arr: string[], i: number, v: string) => arr.map((x, j) => (j === i ? v : x));
  const ready = chosen.every(Boolean) && comments.every((c) => c.trim().length >= COMMENT_MIN);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("제출한 뒤에는 수정할 수 없어요. 제출할까요?")) e.preventDefault();
      }}
      className="space-y-5"
    >
      <input type="hidden" name="roundId" value={roundId} />

      {picks > 1 && (
        <p className="text-sm text-soft">
          서로 다른 동료 <b className="text-white">{picks}명</b>을 골라 주세요. 순서와 상관없이 모두 같은 1표예요.
        </p>
      )}

      {chosen.map((value, i) => {
        // 다른 칸에서 이미 고른 동료는 목록에서 뺀다
        const taken = new Set(chosen.filter((_, j) => j !== i));
        const len = comments[i].trim().length;
        return (
          <fieldset key={i} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
            <legend className="px-1 text-xs font-bold tracking-[0.18em] text-coral">
              {picks > 1 ? `PICK ${i + 1}` : "PICK"}
            </legend>
            <select
              name="nomineeId"
              required
              value={value}
              onChange={(e) => setChosen(set(chosen, i, e.target.value))}
              className="input"
            >
              <option value="" disabled>
                동료를 선택해 주세요
              </option>
              {options
                .filter((o) => !taken.has(o.id))
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
            </select>
            <textarea
              name="comment"
              required
              minLength={COMMENT_MIN}
              maxLength={COMMENT_MAX}
              rows={3}
              value={comments[i]}
              onChange={(e) => setComments(set(comments, i, e.target.value))}
              placeholder="이 동료를 추천하는 이유를 적어 주세요"
              className="input resize-y leading-relaxed"
            />
            <span className={`block text-right text-xs ${len >= COMMENT_MIN ? "text-muted" : "text-white/40"}`}>
              {len} / {COMMENT_MAX}자 · 최소 {COMMENT_MIN}자
            </span>
          </fieldset>
        );
      })}

      <p className="flex gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-muted">
        <LockSimple size={16} weight="fill" className="mt-0.5 shrink-0 text-sky" />
        <span>
          누가 누구를 뽑았는지는 마스터를 포함해 아무도 볼 수 없어요. 코멘트는 작성자 정보 없이 그대로 전달되니,
          내용으로 내가 드러나지 않게 써 주세요.
        </span>
      </p>

      {state.error && <p className="text-sm text-coral">{state.error}</p>}

      <button type="submit" disabled={pending || !ready} className="btn-primary w-full">
        {pending ? (
          "제출하는 중…"
        ) : (
          <>
            투표 제출 <ArrowRight size={16} weight="bold" />
          </>
        )}
      </button>
    </form>
  );
}
