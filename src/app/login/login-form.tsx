"use client";

import { useActionState } from "react";
import { requestLoginLink, type LoginState } from "./actions";

export function LoginForm({ linkError }: { linkError: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestLoginLink, {});

  if (state.sent) {
    return (
      <div className="card text-center">
        <p className="text-lg font-semibold">메일함을 확인해 주세요 📬</p>
        <p className="mt-2 text-sm text-muted">
          등록된 이메일이라면 로그인 링크를 보냈어요.
          <br />
          링크는 이 브라우저에서 열어 주세요.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-4">
      {linkError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          로그인 링크가 만료되었거나 다른 브라우저에서 열렸어요. 다시 요청해 주세요.
        </p>
      )}
      <label className="block">
        <span className="text-sm font-medium">회사 이메일</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="name@company.com"
          className="input mt-1"
        />
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "보내는 중…" : "로그인 링크 받기"}
      </button>
    </form>
  );
}
