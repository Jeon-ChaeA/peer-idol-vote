import type { Metadata } from "next";
import { Suspense } from "react";
import { getSessionMember } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { PersonalView } from "@/components/personal-view";

export const metadata: Metadata = { title: APP_NAME, robots: { index: false, follow: false } };

/** 이메일 인증번호로 로그인한 직원의 화면 */
export default function MePage() {
  return (
    <main className="page">
      <Suspense fallback={<div className="card h-72 animate-pulse" />}>
        <BySession />
      </Suspense>
    </main>
  );
}

async function BySession() {
  return <PersonalView me={await getSessionMember()} token={null} />;
}
