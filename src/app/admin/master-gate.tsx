import { getCurrentMember } from "@/lib/auth";

/** 마스터가 아니면 내용을 보여 주지 않는다 (실제 권한 검사는 Server Action에서 다시 함) */
export async function MasterGate({ children }: { children: React.ReactNode }) {
  const me = await getCurrentMember();
  if (me?.role !== "master") {
    return <p className="card text-center text-muted">마스터만 볼 수 있는 페이지예요.</p>;
  }
  return <>{children}</>;
}
