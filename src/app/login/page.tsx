import { APP_NAME } from "@/lib/brand";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="page-narrow">
      <div className="text-center">
        <span className="pill">마스터 전용</span>
        <h1 className="h1-sm mt-4 sm:mt-5">{APP_NAME}</h1>
        <p className="mt-3 mb-8 text-sm leading-relaxed text-muted sm:mb-10">
          관리 화면은 마스터만 들어갈 수 있어요.
          <br />
          직원은 마스터에게 받은 개인 투표 링크로 참여해 주세요.
        </p>
      </div>
      <LoginForm />
    </main>
  );
}
