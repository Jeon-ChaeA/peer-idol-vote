"use client";

import { useState, useTransition } from "react";

type Result = { ok?: boolean; error?: string };

export function ActionButton({
  action,
  children,
  confirmText,
  variant = "secondary",
}: {
  action: () => Promise<Result>;
  children: React.ReactNode;
  confirmText?: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        className={`btn-${variant}`}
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
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
