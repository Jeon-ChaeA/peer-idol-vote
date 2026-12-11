import { Suspense } from "react";
import { APP_NAME } from "@/lib/brand";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-md px-5 py-20">
      <div className="text-center">
        <span className="pill">마스터 전용</span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight">{APP_NAME}</h1>
        <p className="mt-3 mb-10 text-sm text-muted">
          관리 화면은 마스터만 들어갈 수 있어요.
          <br />
          직원은 마스터에게 받은 개인 투표 링크로 참여해 주세요.
        </p>
      </div>
      <Suspense fallback={<div className="card h-48" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  return <LoginForm linkError={sp.error === "link"} />;
}
