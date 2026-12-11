import type { PollStatus } from "@/lib/data";

const LABEL: Record<PollStatus, [string, string]> = {
  draft: ["준비", "border border-white/15 text-muted"],
  voting: ["진행 중", "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"],
  closed: ["마감", "border border-amber-400/30 bg-amber-400/10 text-amber-300"],
  published: ["공유 완료", "border border-coral/40 bg-coral/10 text-coral"],
};

export function StatusBadge({ status }: { status: PollStatus }) {
  const [label, cls] = LABEL[status];
  return <span className={`badge ${cls}`}>{label}</span>;
}
