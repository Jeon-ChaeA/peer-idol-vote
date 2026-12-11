import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="text-center text-2xl font-bold">동료들의 우상 ✨</h1>
      <p className="mt-2 mb-8 text-center text-sm text-muted">
        등록된 회사 이메일로 로그인 링크를 보내 드려요.
      </p>
      <Suspense fallback={<div className="card h-40" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  return <LoginForm linkError={sp.error === "link"} />;
}
