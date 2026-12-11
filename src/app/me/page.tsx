import { Suspense } from "react";
import { getCurrentMember } from "@/lib/auth";
import { getCommentsFor, listMyAwards, listNotifications } from "@/lib/data";
import { MarkRead } from "./mark-read";

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function MePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">내 결과</h1>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <MyResults />
      </Suspense>
    </main>
  );
}

async function MyResults() {
  const me = await getCurrentMember();
  if (!me) return <p className="card text-sm">등록된 직원만 이용할 수 있어요.</p>;

  const [awards, notifications] = await Promise.all([listMyAwards(me.id), listNotifications(me.id)]);
  const withComments = await Promise.all(
    awards.map(async (a) => ({ ...a, comments: await getCommentsFor(a.poll_id, me.id) })),
  );
  const hasUnread = notifications.some((n) => !n.read_at);

  return (
    <div className="space-y-6">
      <MarkRead hasUnread={hasUnread} />

      {withComments.length === 0 ? (
        <p className="card text-center text-muted">아직 받은 결과가 없어요.</p>
      ) : (
        withComments.map((a) => (
          <section key={a.poll_id} className="card">
            <p className="text-sm text-muted">{a.polls.title}</p>
            <h2 className="mt-1 text-xl font-bold">
              {MEDAL[a.rank]} {me.name}님, 동료들의 우상 {a.rank}등으로 선정되었어요!
            </h2>
            <h3 className="mt-6 mb-3 text-sm font-semibold">동료들이 남긴 이야기 ({a.comments.length})</h3>
            <ul className="space-y-3">
              {a.comments.map((c, i) => (
                <li key={i} className="whitespace-pre-wrap rounded-xl bg-brand-soft px-4 py-3 text-sm leading-relaxed">
                  {c}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {notifications.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold">알림</h2>
          <ul className="divide-y divide-line text-sm">
            {notifications.map((n) => (
              <li key={n.id} className="flex items-center justify-between py-2">
                <span>{n.kind === "award" ? "🏆 동료들의 우상 결과가 도착했어요" : n.kind}</span>
                <span className="text-xs text-muted">
                  {!n.read_at && <span className="badge mr-2 bg-red-100 text-red-700">NEW</span>}
                  {new Date(n.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
