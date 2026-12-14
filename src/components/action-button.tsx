"use client";

import { useState, useTransition } from "react";

type Result = { ok?: boolean; error?: string };

export function ActionButton({
  action,
  children,
  confirmText,
  variant = "secondary",
  small = false,
  fill = false,
  className = "",
}: {
  action: () => Promise<Result>;
  children: React.ReactNode;
  confirmText?: string;
  variant?: "primary" | "secondary" | "danger";
  small?: boolean;
  /** 부모 칸을 가득 채움 (폰에서 2열 버튼 그리드용) */
  fill?: boolean;
  /** 버튼에 덧붙일 클래스 (예: 큰 화면에서 폭 되돌리기) */
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className={`${fill ? "flex w-full" : "inline-flex"} flex-col gap-1`}>
      <button
        type="button"
        disabled={pending}
        className={`btn-${variant} ${small ? "btn-sm" : ""} ${fill ? "w-full" : ""} ${className}`}
        onClick={() => {
          if (confirmText && !confirm(confirmText)) return;
          setError(null);
          start(async () => {
            const res = await action();
            if (res.error) setError(res.error);
          });
        }}
      >
        {pending ? "처리 중…" : children}
      </button>
      {error && <span className="text-xs text-coral">{error}</span>}
    </span>
  );
}
