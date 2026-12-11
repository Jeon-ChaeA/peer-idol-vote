import { redirect } from "next/navigation";

// 직원은 개인 링크(/v/...)로만 들어오고, 루트는 마스터 관리 화면으로 보낸다
export default function Home() {
  redirect("/admin");
}
