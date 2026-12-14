import Link from "next/link";
import type { Member } from "@/lib/auth";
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
import { VoteFormLazy } from "@/app/v/[token]/vote-form-lazy";
import { MarkRead } from "@/app/v/[token]/mark-read";

export async function PersonalView({ me, token }: { me: Member | null; token: string | null }) {
  if (!me) {
    return (
      <div className="card text-center">
        <LinkBreak size={40} className="mx-auto mb-3 text-muted" />
        <p className="text-lg font-bold">{token ? "링크를 확인할 수 없어요" : "로그인이 필요해요"}</p>
        <p className="mt-2 text-sm text-muted">
          {token
            ? "링크가 잘못되었거나 새로 발급되었어요. 첫 화면에서 이메일로 들어오거나, 마스터에게 새 링크를 요청해 주세요."
            : "첫 화면에서 회사 이메일로 인증번호를 받아 다시 시작해 주세요."}
        </p>
        <Link href="/" className="btn-primary mt-6">
          이메일로 인증하러 가기
        </Link>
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
    <div className="space-y-5 xs:space-y-6 sm:space-y-8">
      <MarkRead token={token} hasUnread={hasUnread} />

      <header>
        <span className="pill">익명 롤링페이퍼</span>
        <h1 className="h1 mt-4 sm:mt-5">{APP_NAME}</h1>
        <p className="mt-1.5 text-base font-semibold text-coral ph:text-lg">{APP_TAGLINE}</p>
        <p className="mt-3 text-[15px] leading-relaxed text-soft sm:text-base">
          {me.name}님, 안녕하세요. 동료들에게 마음을 한 장씩 담아 전해 주세요.
        </p>
      </header>

      {hasUnread && (
        <div className="notice-award">
          <BellRinging size={26} weight="fill" className="mt-0.5 shrink-0 text-coral sm:mt-0" />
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
              <h2 className="h2 mt-2">{poll.title}</h2>
              <div className="mt-5 sm:mt-6">
                {done ? (
                  <div className="notice-done">
                    <CheckCircle size={36} weight="fill" className="mx-auto mb-2 text-sky" />
                    <p className="font-bold text-white">이미 참여했어요</p>
                    <p className="mt-1 text-sm text-soft">결과가 공유되면 {token ? "이 링크에서" : "여기서"} 확인할 수 있어요.</p>
                  </div>
                ) : candidates.length === 0 ? (
                  <p className="text-sm text-muted">선택할 수 있는 동료가 없어요.</p>
                ) : (
                  <VoteFormLazy
                    token={token}
                    memberId={me.id}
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
            <h2 className="h2 mt-3 flex flex-wrap items-center gap-x-2">
              <RankIcon rank={rank} /> 동료들의 최애 {rank}등으로 뽑혔어요
            </h2>
          ) : (
            <h2 className="h2 mt-3 flex flex-wrap items-center gap-x-2">{me.name}님에게 온 롤링페이퍼</h2>
          )}
          <p className="mt-1 text-sm text-muted">
            {messages.length}장 · 작성자 정보 없이, 무작위 순서로 보여 드려요.
          </p>
          {messages.length === 0 ? (
            <p className="mt-6 text-sm text-muted">아직 받은 글이 없어요.</p>
          ) : (
            <ul className="mt-5 grid gap-2.5 sm:mt-6 sm:grid-cols-2 sm:gap-3">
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
          <p className="mt-2 text-sm text-muted">투표가 열리면 다시 방문해 주세요.</p>
        </div>
      )}

      <p className="flex items-start justify-center gap-1.5 px-2 text-center text-xs leading-relaxed text-muted">
        <Envelope size={14} />
        {token ? `이 링크는 ${me.name}님 전용이에요. 다른 사람과 공유하지 마세요.` : `${me.name}님으로 로그인되어 있어요.`}
      </p>
    </div>
  );
}
