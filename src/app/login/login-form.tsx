"use client";

import { useActionState } from "react";
import { requestLoginLink, type LoginState } from "./actions";
import { ArrowRight, EnvelopeSimple } from "@phosphor-icons/react";

export function LoginForm({ linkError }: { linkError: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestLoginLink, {});

  if (state.sent) {
    return (
      <div className="card text-center">
        <EnvelopeSimple size={40} className="mx-auto mb-3 text-coral" />
        <p className="text-lg font-bold">메일함을 확인해 주세요</p>
        <p className="mt-2 text-sm text-muted">
          마스터로 등록된 이메일이라면 로그인 링크를 보냈어요.
          <br />
          링크는 이 브라우저에서 열어 주세요.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-5">
      {linkError && (
        <p className="rounded-[10px] border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral">
          로그인 링크가 만료되었거나 다른 브라우저에서 열렸어요. 다시 요청해 주세요.
        </p>
      )}
      <label className="block">
        <span className="label">마스터 이메일</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="name@seaburysolutions.com"
          className="input mt-2"
        />
      </label>
      {state.error && <p className="text-sm text-coral">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "보내는 중…" : <>로그인 링크 받기 <ArrowRight size={16} weight="bold" /></>}
      </button>
    </form>
  );
}
