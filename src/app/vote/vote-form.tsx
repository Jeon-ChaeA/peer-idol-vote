"use client";

import { useActionState, useState } from "react";
import { submitVote, type VoteState } from "./actions";

const COMMENT_MIN = 10;
const COMMENT_MAX = 500;

type Option = { id: string; name: string };

export function VoteForm({ roundId, options }: { roundId: string; options: Option[] }) {
  const [state, action, pending] = useActionState<VoteState, FormData>(submitVote, {});
  const [comment, setComment] = useState("");

  if (state.ok) {
    return (
      <p className="rounded-xl bg-brand-soft px-4 py-6 text-center font-semibold text-brand">
        투표 완료! 소중한 한 표 고마워요 💜
      </p>
    );
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("제출한 뒤에는 수정할 수 없어요. 제출할까요?")) e.preventDefault();
      }}
      className="space-y-4"
    >
      <input type="hidden" name="roundId" value={roundId} />

      <label className="block">
        <span className="text-sm font-medium">누가 우리의 우상인가요?</span>
        <select name="nomineeId" required defaultValue="" className="input mt-1">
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
        <span className="text-sm font-medium">그렇게 생각한 이유</span>
        <textarea
          name="comment"
          required
          minLength={COMMENT_MIN}
          maxLength={COMMENT_MAX}
          rows={5}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="이 동료의 어떤 모습이 멋졌나요?"
          className="input mt-1 resize-y"
        />
        <span className="mt-1 block text-right text-xs text-muted">
          {comment.trim().length} / {COMMENT_MAX}자 (최소 {COMMENT_MIN}자)
        </span>
      </label>

      <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">
        🔒 누가 누구를 뽑았는지는 마스터를 포함해 아무도 볼 수 없어요. 코멘트는 작성자 정보 없이 그대로
        전달되니, 내용으로 내가 드러나지 않게 써 주세요.
      </p>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "제출하는 중…" : "투표 제출"}
      </button>
    </form>
  );
}
