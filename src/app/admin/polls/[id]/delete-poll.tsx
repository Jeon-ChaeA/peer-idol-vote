"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash, Warning } from "@phosphor-icons/react";
import { deletePoll, type ActionResult } from "../../actions";

/** 투표 삭제 영역. 데이터가 있는 투표는 제목을 똑같이 입력해야 버튼이 켜진다. */
export function DeletePoll({ pollId, title, hasData }: { pollId: string; title: string; hasData: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult, FormData>(deletePoll.bind(null, pollId), {});
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.ok) router.replace("/admin");
  }, [state.ok, router]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-danger btn-sm w-full ph:w-auto">
        <Trash size={14} weight="bold" /> 투표 삭제
      </button>
    );
  }

  const ready = !hasData || typed.trim() === title.trim();

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`"${title}" 투표를 삭제할까요? 되돌릴 수 없어요.`)) e.preventDefault();
      }}
      className="space-y-3 rounded-xl border border-red-400/30 bg-red-500/5 p-4"
    >
      <p className="flex items-start gap-2 text-sm leading-relaxed text-red-200">
        <Warning size={18} weight="fill" className="mt-0.5 shrink-0 text-red-300" />
        {hasData
          ? "이 투표의 롤링페이퍼, 최애 픽, 결과, 알림이 모두 함께 지워지고 되돌릴 수 없어요. 직원들도 더 이상 볼 수 없어요."
          : "아직 시작하지 않은 투표예요. 삭제하면 목록에서 사라져요."}
      </p>
      {hasData && (
        <label className="block">
          <span className="text-xs text-muted">
            확인을 위해 투표 제목 <b className="text-white">{title}</b> 을(를) 똑같이 입력해 주세요.
          </span>
          <input
            name="confirmTitle"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            placeholder={title}
            className="input mt-2"
          />
        </label>
      )}
      {state.error && <p className="text-sm text-coral">{state.error}</p>}
      <div className="grid gap-2 ph:grid-cols-2 sm:max-w-sm">
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary btn-sm">
          취소
        </button>
        <button type="submit" disabled={!ready || pending} className="btn-danger btn-sm">
          <Trash size={14} weight="bold" /> {pending ? "삭제하는 중…" : "영구 삭제"}
        </button>
      </div>
    </form>
  );
}
