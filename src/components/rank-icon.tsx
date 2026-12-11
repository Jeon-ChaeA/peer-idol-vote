import { Medal, Trophy } from "@phosphor-icons/react/ssr";

const COLOR: Record<number, string> = {
  1: "text-[#f5c451]",
  2: "text-[#c9d0dc]",
  3: "text-[#d08a5c]",
};

/** 순위 아이콘: 1등은 트로피, 2·3등은 메달 */
export function RankIcon({ rank, size = 28 }: { rank: number; size?: number }) {
  const Icon = rank === 1 ? Trophy : Medal;
  return <Icon size={size} weight="fill" className={`inline-block shrink-0 align-[-0.2em] ${COLOR[rank] ?? "text-muted"}`} />;
}
