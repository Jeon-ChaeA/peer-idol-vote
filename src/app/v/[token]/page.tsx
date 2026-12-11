import type { Metadata } from "next";
import { Suspense } from "react";
import { getMemberByToken } from "@/lib/auth";
import {
  getMessagesFor,
  hasParticipated,
  listMembers,
  listNotifications,
  listPublishedForMe,
  listVotingPolls,
} from "@/lib/data";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { requiredPicks } from "@/lib/rules";
import { RankIcon } from "@/components/rank-icon";
import { BellRinging, CalendarBlank, CheckCircle, LinkBreak, Envelope } from "@phosphor-icons/react/ssr";
import { VoteFormLazy } from "./vote-form-lazy";
import { MarkRead } from "./mark-read";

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

  const [voting, members, published, notifications] = await Promise.all([
    listVotingPolls(),
    listMembers(true),
    listPublishedForMe(me.id),
    listNotifications(me.id),
  ]);
  const papers = await Promise.all(
    published.map(async (p) => ({ ...p, messages: await getMessagesFor(p.poll.id, me.id) })),
  );
  const hasUnread = notifications.some((n) => !n.read_at);
  const others = members.filter((m) => m.id !== me.id).map((m) => ({ id: m.id, name: m.name }));

  return (
    <div className="space-y-8">
      <MarkRead token={token} hasUnread={hasUnread} />

      <header>
        <span className="pill">익명 동료 투표</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">{APP_NAME}</h1>
        <p className="mt-3 text-soft">
          {me.name}님, 안녕하세요. {APP_TAGLINE}
        </p>
      </header>

      {hasUnread && (
        <div className="notice-award">
          <BellRinging size={28} weight="fill" className="shrink-0 text-coral" />
          <div>
            <p className="font-bold text-white">결과가 공유되었어요!</p>
            <p className="text-sm text-soft">동료들이 {me.name}님께 남긴 롤링페이퍼를 아래에서 확인해 보세요.</p>
          </div>
        </div>
      )}

      {/* 진행 중인 투표 */}
      {await Promise.all(
        voting.map(async ({ poll, round }) => {
          const done = await hasParticipated(round.id, me.id);
          const candidates = round.candidate_ids
            ? others.filter((m) => round.candidate_ids!.includes(m.id))
            : others;

          return (
            <section key={round.id} className="card">
              <p className="eyebrow">{round.kind === "runoff" ? "RUNOFF · 결선투표" : "ROLLING PAPER · 최애 픽"}</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{poll.title}</h2>
              <div className="mt-6">
                {done ? (
                  <div className="notice-done">
                    <CheckCircle size={36} weight="fill" className="mx-auto mb-2 text-sky" />
                    <p className="font-bold text-white">이미 참여했어요</p>
                    <p className="mt-1 text-sm text-soft">결과가 공유되면 이 링크에서 확인할 수 있어요.</p>
                  </div>
                ) : candidates.length === 0 ? (
                  <p className="text-sm text-muted">선택할 수 있는 동료가 없어요.</p>
                ) : (
                  <VoteFormLazy
                    token={token}
                    roundId={round.id}
                    kind={round.kind}
                    colleagues={round.kind === "main" ? others : []}
                    candidates={candidates}
                    picks={requiredPicks(round.kind, candidates.length)}
                  />
                )}
              </div>
            </section>
          );
        }),
      )}

      {/* 공유된 결과: 나에게 온 롤링페이퍼 */}
      {papers.map(({ poll, rank, messages }) => (
        <section key={poll.id} className={`card ${rank ? "card-glow" : ""}`}>
          <p className="eyebrow">ROLLING PAPER · {poll.title}</p>
          {rank ? (
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
              <RankIcon rank={rank} /> 동료들의 최애 {rank}등으로 뽑혔어요
            </h2>
          ) : (
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight">{me.name}님에게 온 롤링페이퍼</h2>
          )}
          <p className="mt-1 text-sm text-muted">
            {messages.length}장 · 작성자 정보 없이, 무작위 순서로 보여 드려요.
          </p>
          {messages.length === 0 ? (
            <p className="mt-6 text-sm text-muted">아직 받은 글이 없어요.</p>
          ) : (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {messages.map((m, i) => (
                <li key={i} className="quote">
                  {m}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {voting.length === 0 && papers.length === 0 && (
        <div className="card text-center">
          <CalendarBlank size={40} className="mx-auto mb-3 text-muted" />
          <p className="font-bold">지금 진행 중인 투표가 없어요</p>
          <p className="mt-2 text-sm text-muted">투표가 열리면 이 링크로 다시 들어와 주세요.</p>
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <Envelope size={14} /> 이 링크는 {me.name}님 전용이에요. 다른 사람과 공유하지 마세요.
      </p>
    </div>
  );
}
