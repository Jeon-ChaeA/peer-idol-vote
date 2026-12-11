import type { PollStatus } from "@/lib/data";

const LABEL: Record<PollStatus, [string, string]> = {
  draft: ["준비", "bg-gray-100 text-gray-700"],
  voting: ["진행 중", "bg-green-100 text-green-800"],
  closed: ["마감", "bg-amber-100 text-amber-800"],
  published: ["전송 완료", "bg-brand-soft text-brand"],
};

export function StatusBadge({ status }: { status: PollStatus }) {
  const [label, cls] = LABEL[status];
  return <span className={`badge ${cls}`}>{label}</span>;
}
