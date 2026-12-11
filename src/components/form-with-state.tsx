"use client";

import { useActionState, useEffect, useRef } from "react";

type Result = { ok?: boolean; error?: string; message?: string };

/** Server Action 폼: 에러 표시 + 성공하면 입력칸 비우기 */
export function FormWithState({
  action,
  children,
  className,
}: {
  action: (prev: Result, formData: FormData) => Promise<Result>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState<Result, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={formAction} className={className}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.error && <p className="w-full text-sm text-coral">{state.error}</p>}
      {state.ok && state.message && <p className="w-full text-sm text-sky">{state.message}</p>}
    </form>
  );
}
