import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionMember } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { EntryForm } from "./entry-form";

/** 직원 공용 입구: 회사 이메일 → 인증번호 → 내 화면(/me) */
export default function EntryPage() {
  return (
    <main className="page-narrow">
      <div className="text-center">
        <span className="pill">익명 롤링페이퍼</span>
        <h1 className="h1 mt-4 sm:mt-5">{APP_NAME}</h1>
        <p className="mt-1.5 text-base font-semibold text-coral ph:text-lg">{APP_TAGLINE}</p>
        <p className="mt-3 mb-8 text-sm leading-relaxed text-muted sm:mb-10">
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
