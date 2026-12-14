"use client";

import { useActionState, useState } from "react";
import { ArrowRight, EnvelopeSimple, Info } from "@phosphor-icons/react";
import { requestCode, verifyCode, type EntryState } from "./entry-actions";

export function EntryForm() {
  const [sendState, send, sending] = useActionState<EntryState, FormData>(requestCode, {});
  const [verifyState, verify, verifying] = useActionState<EntryState, FormData>(verifyCode, {});
  const [restartAt, setRestartAt] = useState<EntryState | null>(null);

  // "다른 이메일로" 를 누르면 마지막 발송 결과를 무시하고 1단계로
  const onCodeStep = sendState.step === "code" && restartAt !== sendState;

  if (!onCodeStep) {
    return (
      <form action={send} className="card space-y-4 sm:space-y-5">
        <label className="block">
          <span className="label">회사 이메일</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={sendState.email}
            placeholder="name@seaburysolutions.com"
            className="input mt-2"
          />
        </label>
        {sendState.error && <p className="text-sm text-coral">{sendState.error}</p>}
        <button type="submit" disabled={sending} className="btn-primary w-full">
          {sending ? (
            "인증번호 보내는 중…"
          ) : (
            <>
              이메일로 인증번호 받기 <ArrowRight size={16} weight="bold" />
            </>
          )}
        </button>
      </form>
    );
  }

  return (
    <form action={verify} className="card space-y-4 sm:space-y-5">
      <input type="hidden" name="email" value={sendState.email} />
      <div className="flex items-start gap-3">
        <EnvelopeSimple size={28} className="shrink-0 text-coral" />
        <div className="text-sm">
          <p className="font-semibold break-all text-white">{sendState.email}</p>
          <p className="mt-1 text-muted">{sendState.info}</p>
        </div>
      </div>

      {sendState.devCode && (
        <p className="flex gap-2 rounded-[10px] border border-sky/30 bg-navy/20 px-4 py-3 text-sm text-soft">
          <Info size={18} className="mt-0.5 shrink-0 text-sky" />
          <span>
            개발 모드: 메일 발송 설정이 없어서 인증번호를 화면에 보여 드려요 →{" "}
            <b className="font-mono tracking-widest text-white">{sendState.devCode}</b>
          </span>
        </p>
      )}

      <label className="block">
        <span className="label">메일로 받은 인증번호 6자리</span>
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoFocus
          placeholder="000000"
          className="input mt-2 text-center font-mono text-2xl tracking-[0.35em] xs:tracking-[0.5em] sm:text-2xl"
        />
      </label>
      {verifyState.error && <p className="text-sm text-coral">{verifyState.error}</p>}
      <button type="submit" disabled={verifying} className="btn-primary w-full">
        {verifying ? (
          "인증번호 확인 중…"
        ) : (
          <>
            인증하고 롤링페이퍼 쓰기 <ArrowRight size={16} weight="bold" />
          </>
        )}
      </button>
      <button type="button" onClick={() => setRestartAt(sendState)} className="min-h-11 w-full text-sm text-muted hover:text-white">
        이메일 다시 입력하기 · 인증번호 다시 받기
      </button>
    </form>
  );
}
