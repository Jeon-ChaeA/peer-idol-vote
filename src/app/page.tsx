import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionMember } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { EntryForm } from "./entry-form";

/** 직원 공용 입구: 회사 이메일 → 인증번호 → 내 화면(/me) */
export default function EntryPage() {
  return (
    <main className="mx-auto w-full max-w-md px-5 py-20">
      <div className="text-center">
        <span className="pill">익명 롤링페이퍼</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight">{APP_NAME}</h1>
        <p className="mt-2 text-lg font-semibold text-coral">{APP_TAGLINE}</p>
        <p className="mt-3 mb-10 text-sm text-muted">
          동료들에게 롤링페이퍼를 쓰고, 나의 최애 동료를 골라 주세요.
          <br />
          회사 이메일로 인증번호를 받아 들어와 주세요.
        </p>
      </div>
      <Suspense fallback={<div className="card h-48 animate-pulse" />}>
        <AlreadyIn />
      </Suspense>
      <p className="mt-8 text-center text-xs text-muted">
        <Link href="/login" className="hover:text-white">
          마스터 로그인
        </Link>
      </p>
    </main>
  );
}

async function AlreadyIn() {
  if (await getSessionMember()) redirect("/me");
  return <EntryForm />;
}
