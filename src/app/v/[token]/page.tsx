import type { Metadata } from "next";
import { Suspense } from "react";
import { getMemberByToken } from "@/lib/auth";
import { getCommentsFor, hasParticipated, listMembers, listMyAwards, listNotifications, listVotingPolls } from "@/lib/data";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { VoteForm } from "./vote-form";
import { requiredPicks } from "@/lib/rules";
import { MarkRead } from "./mark-read";
import { RankIcon } from "@/components/rank-icon";
import { BellRinging, CalendarBlank, CheckCircle, LinkBreak } from "@phosphor-icons/react/ssr";

export const metadata: Metadata = {
  title: APP_NAME,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};


export default function PersonalPage({ params }: PageProps<"/v/[token]">) {
  return (
    <main className="page">
      <Suspense fallback={<div className="card h-72 animate-pulse" />}>
        <Personal params={params} />
      </Suspense>
    </main>
  );
}

async function Personal({ params }: { params: PageProps<"/v/[token]">["params"] }) {
  const { token } = await params;
  const me = await getMemberByToken(token);

  if (!me) {
    return (
      <div className="card text-center">
        <LinkBreak size={40} className="mx-auto mb-3 text-muted" />
        <p className="text-lg font-bold">링크를 확인할 수 없어요</p>
        <p className="mt-2 text-sm text-muted">
          링크가 잘못되었거나 새로 발급되었어요. 마스터에게 내 투표 링크를 다시 요청해 주세요.
        </p>
      </div>
    );
  }

  const [voting, members, awards, notifications] = await Promise.all([
    listVotingPolls(),
    listMembers(true),
    listMyAwards(me.id),
    listNotifications(me.id),
  ]);
  const awardsWithComments = await Promise.all(
    awards.map(async (a) => ({ ...a, comments: await getCommentsFor(a.poll_id, me.id) })),
  );
  const unread = notifications.filter((n) => !n.read_at && n.kind === "award");

  return (
    <div className="space-y-8">
      <MarkRead token={token} hasUnread={unread.length > 0} />

      <header>
        <span className="pill">익명 동료 투표</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">{APP_NAME}</h1>
        <p className="mt-3 text-soft">
          {me.name}님, 안녕하세요. {APP_TAGLINE}
        </p>
      </header>

      {unread.length > 0 && (
        <div className="notice-award">
          <BellRinging size={28} weight="fill" className="shrink-0 text-coral" />
          <div>
            <p className="font-bold text-white">결과가 도착했어요!</p>
            <p className="text-sm text-soft">동료들이 {me.name}님께 보낸 이야기를 아래에서 확인해 보세요.</p>
          </div>
        </div>
      )}

      {awardsWithComments.map((a) => (
        <section key={a.poll_id} className="card card-glow">
          <p className="eyebrow">{a.polls.title}</p>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
            <RankIcon rank={a.rank} /> {a.rank}등으로 선정되었어요
          </h2>
          <p className="mt-1 text-sm text-muted">작성자 정보 없이, 무작위 순서로 보여 드려요.</p>
          <ul className="mt-6 space-y-3">
            {a.comments.map((c, i) => (
              <li key={i} className="quote">
                {c}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {voting.length === 0 && awardsWithComments.length === 0 && (
        <div className="card text-center">
          <CalendarBlank size={40} className="mx-auto mb-3 text-muted" />
          <p className="font-bold">지금 진행 중인 투표가 없어요</p>
          <p className="mt-2 text-sm text-muted">투표가 열리면 이 링크로 다시 들어와 주세요.</p>
        </div>
      )}

      {await Promise.all(
        voting.map(async ({ poll, round }) => {
          const done = await hasParticipated(round.id, me.id);
          const pool = round.candidate_ids ? members.filter((m) => round.candidate_ids!.includes(m.id)) : members;
          const options = pool.filter((m) => m.id !== me.id).map((m) => ({ id: m.id, name: m.name }));

          return (
            <section key={round.id} className="card">
              <div className="flex flex-wrap items-center gap-2">
                <p className="eyebrow">{round.kind === "runoff" ? "RUNOFF · 결선투표" : "VOTE · 투표"}</p>
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{poll.title}</h2>
              {round.kind === "runoff" && (
                <p className="mt-2 text-sm text-soft">1등이 동점이라 결선을 진행해요. 아래 후보 중 한 명을 골라 주세요.</p>
              )}
              {round.kind === "main" && (
                <p className="mt-2 text-sm text-soft">함께 일하며 빛났던 동료 {requiredPicks("main", members.length - 1)}명을 추천해 주세요.</p>
              )}
              <div className="mt-6">
                {done ? (
                  <div className="notice-done">
                    <CheckCircle size={36} weight="fill" className="mx-auto mb-2 text-sky" />
                    <p className="font-bold text-white">이미 참여했어요</p>
                    <p className="mt-1 text-sm text-soft">결과 발표를 기다려 주세요.</p>
                  </div>
                ) : options.length === 0 ? (
                  <p className="text-sm text-muted">선택할 수 있는 동료가 없어요.</p>
                ) : (
                  <VoteForm
                    token={token}
                    roundId={round.id}
                    options={options}
                    picks={requiredPicks(round.kind, options.length)}
                  />
                )}
              </div>
            </section>
          );
        }),
      )}

      <p className="text-center text-xs text-muted">
        이 링크는 {me.name}님 전용이에요. 다른 사람과 공유하지 마세요.
      </p>
    </div>
  );
}
