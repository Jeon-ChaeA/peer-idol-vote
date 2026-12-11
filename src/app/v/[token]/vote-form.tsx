"use client";

import { useActionState, useState } from "react";
import { submitVote, type VoteState } from "./actions";
import { ArrowRight, CheckCircle, LockSimple } from "@phosphor-icons/react";

const COMMENT_MIN = 10;
const COMMENT_MAX = 500;

type Option = { id: string; name: string };

export function VoteForm({ token, roundId, options }: { token: string; roundId: string; options: Option[] }) {
  const [state, action, pending] = useActionState<VoteState, FormData>(submitVote.bind(null, token), {});
  const [comment, setComment] = useState("");

  if (state.ok) {
    return (
      <div className="notice-done">
        <CheckCircle size={36} weight="fill" className="mx-auto mb-2 text-sky" />
        <p className="text-lg font-bold text-white">투표 완료!</p>
        <p className="mt-1 text-sm text-soft">소중한 한 표 고마워요. 결과 발표를 기다려 주세요.</p>
      </div>
    );
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("제출한 뒤에는 수정할 수 없어요. 제출할까요?")) e.preventDefault();
      }}
      className="space-y-5"
    >
      <input type="hidden" name="roundId" value={roundId} />

      <label className="block">
        <span className="label">누구를 추천하고 싶나요?</span>
        <select name="nomineeId" required defaultValue="" className="input mt-2">
          <option value="" disabled>
            동료를 선택해 주세요
          </option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="label">그렇게 생각한 이유</span>
        <textarea
          name="comment"
          required
          minLength={COMMENT_MIN}
          maxLength={COMMENT_MAX}
          rows={5}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="이 동료를 추천하는 이유를 적어 주세요"
          className="input mt-2 resize-y leading-relaxed"
        />
        <span className="mt-1 block text-right text-xs text-muted">
          {comment.trim().length} / {COMMENT_MAX}자 · 최소 {COMMENT_MIN}자
        </span>
      </label>

      <p className="flex gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-muted">
        <LockSimple size={16} weight="fill" className="mt-0.5 shrink-0 text-sky" />
        <span>누가 누구를 뽑았는지는 마스터를 포함해 아무도 볼 수 없어요. 코멘트는 작성자 정보 없이 그대로
        전달되니, 내용으로 내가 드러나지 않게 써 주세요.</span>
      </p>

      {state.error && <p className="text-sm text-coral">{state.error}</p>}

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "제출하는 중…" : <>투표 제출 <ArrowRight size={16} weight="bold" /></>}
      </button>
    </form>
  );
}
