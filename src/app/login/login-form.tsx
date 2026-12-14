"use client";

import { useActionState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { login, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={action} className="card space-y-4 sm:space-y-5">
      <label className="block">
        <span className="label">마스터 이메일</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          placeholder="name@seaburysolutions.com"
          className="input mt-2"
        />
      </label>
      <label className="block">
        <span className="label">비밀번호</span>
        <input name="password" type="password" required autoComplete="current-password" className="input mt-2" />
      </label>
      {state.error && <p className="text-sm text-coral">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? (
          "확인 중…"
        ) : (
          <>
            로그인 <ArrowRight size={16} weight="bold" />
          </>
        )}
      </button>
    </form>
  );
}
