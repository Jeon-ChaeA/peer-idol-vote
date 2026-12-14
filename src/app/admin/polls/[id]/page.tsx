import Link from "next/link";
import { Suspense } from "react";
import {
  countParticipations,
  getMessagesFor,
  getOpenRound,
  getPoll,
  getStandings,
  listMembers,
  listMemberTokens,
  listRounds,
} from "@/lib/data";
import { getCurrentMaster } from "@/lib/auth";
import { ActionButton } from "@/components/action-button";
import {
  acceptTie,
  closeCurrentRound,
  openPoll,
  publishResults,
  startRunoff,
} from "../../actions";
import { MasterGate } from "../../master-gate";
import { StatusBadge } from "../../status-badge";
import { DeletePoll } from "./delete-poll";
import { RankIcon } from "@/components/rank-icon";
import { ArrowLeft } from "@phosphor-icons/react/ssr";


export default function PollPage({ params, searchParams }: PageProps<"/admin/polls/[id]">) {
  return (
    <main className="page-wide">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-white">
        <ArrowLeft size={14} weight="bold" /> 투표 관리
      </Link>
      <Suspense fallback={<div className="card mt-4 h-64 animate-pulse" />}>
        <MasterGate>
          <PollDetail params={params} searchParams={searchParams} />
        </MasterGate>
      </Suspense>
    </main>
  );
}

async function PollDetail({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/polls/[id]">["params"];
  searchParams: PageProps<"/admin/polls/[id]">["searchParams"];
}) {
  const { id } = await params;
  const showResults = (await searchParams).results === "1";
  const poll = await getPoll(id);
  if (!poll) return <p className="card mt-4 text-center text-muted">투표를 찾을 수 없어요.</p>;

  const [rounds, openRound, members, tokens, me] = await Promise.all([
    listRounds(id),
    getOpenRound(id),
    listMembers(),
    listMemberTokens(),
    getCurrentMaster(),
  ]);
  const nameOf = (mid: string) => members.find((m) => m.id === mid)?.name ?? "(알 수 없음)";
  const participated = openRound ? await countParticipations(openRound.id) : 0;
  const standings = poll.status === "closed" || poll.status === "published" ? await getStandings(poll) : null;

  return (
    <div className="mt-3 space-y-4 sm:mt-4 sm:space-y-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="h1-sm">{poll.title}</h1>
        <StatusBadge status={poll.status} />
      </div>

      {/* 진행 상태 + 다음 행동 */}
      <section className="card space-y-4 sm:space-y-5">
        {poll.status === "draft" && (
          <>
            <p className="text-sm text-muted">시작하면 활성 직원 모두가 투표할 수 있어요.</p>
            <div className="grid gap-2.5 ph:grid-cols-2 sm:max-w-lg sm:gap-3">
              <ActionButton fill action={openPoll.bind(null, id)} variant="primary" confirmText="투표를 시작할까요?">
                투표 시작
              </ActionButton>
            </div>
          </>
        )}

        {poll.status === "voting" && openRound && (
          <>
            <div>
              <p className="text-sm text-muted">
                {openRound.kind === "runoff"
                  ? `결선투표 진행 중 · 후보: ${openRound.candidate_ids?.map(nameOf).join(", ")}`
                  : "1라운드 진행 중"}
              </p>
              <p className="mt-2 text-[34px] leading-none font-extrabold tracking-tight sm:text-4xl">
                {participated}
                <span className="text-base font-bold text-muted sm:text-lg"> / {openRound.eligible_count}명 참여</span>
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-coral shadow-[0_0_12px_rgb(238_118_94/0.6)]"
                  style={{ width: `${Math.min(100, (participated / Math.max(1, openRound.eligible_count)) * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">누가 참여했는지는 표시하지 않아요.</p>
            </div>
            <div className="grid gap-2.5 ph:grid-cols-2 sm:max-w-lg sm:gap-3">
              {me && tokens[me.id] && (
                <Link href={`/v/${tokens[me.id]}`} className="btn-secondary w-full sm:w-auto">
                  내 링크로 투표하기
                </Link>
              )}
            <ActionButton
              fill
              action={closeCurrentRound.bind(null, id)}
              variant="primary"
              confirmText="투표를 마감할까요? 마감 후에는 더 이상 투표할 수 없어요."
            >
              투표 마감
            </ActionButton>
            </div>
          </>
        )}

        {poll.status === "closed" && standings?.status === "needs_runoff" && (
          <>
            <p className="text-lg font-bold">
              1등이 동점이에요: {standings.tied.map(nameOf).join(", ")}
            </p>
            <p className="text-sm text-muted">
              결선투표를 열면 동점자만 후보로 올라가고 전 직원이 다시 투표해요. 동점자 본인은 자기를 뽑을 수 없어요.
            </p>
            <div className="grid gap-2.5 ph:grid-cols-2 sm:max-w-lg sm:gap-3">
              <ActionButton
                fill
                action={startRunoff.bind(null, id)}
                variant="primary"
                confirmText="결선투표를 시작할까요?"
              >
                결선투표 시작
              </ActionButton>
              <ActionButton
                fill
                action={acceptTie.bind(null, id)}
                confirmText="결선 없이 공동 1등으로 확정할까요?"
              >
                공동 1등으로 확정
              </ActionButton>
            </div>
          </>
        )}

        {poll.status === "closed" && standings?.status === "no_votes" && (
          <p className="text-sm text-muted">투표가 한 표도 없어요.</p>
        )}

        {poll.status === "closed" && standings?.status === "final" && (
          <>
            <p className="text-sm text-muted">
              순위가 확정되었어요. 결과를 확인한 뒤 [결과 공유]를 누르면 모든 직원이 자기에게 온 롤링페이퍼를 보고, 1·2·3등에게는 순위도 알려져요.
            </p>
            <div className="grid gap-2.5 ph:grid-cols-2 sm:max-w-lg sm:gap-3">
              {!showResults && (
                <Link href={`/admin/polls/${id}?results=1`} className="btn-secondary w-full sm:w-auto">
                  결과 보기
                </Link>
              )}
              <ActionButton
                fill
                action={publishResults.bind(null, id)}
                variant="primary"
                confirmText="결과를 공유할까요? 모든 직원에게 알림이 가고, 되돌릴 수 없어요."
              >
                결과 공유
              </ActionButton>
            </div>
          </>
        )}

        {poll.status === "published" && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="text-sm text-muted">
              결과를 공유했어요
              {poll.published_at &&
                ` (${new Date(poll.published_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })})`}
              .
            </p>
            {!showResults && (
              <Link href={`/admin/polls/${id}?results=1`} className="btn-secondary w-full sm:w-auto">
                결과 보기
              </Link>
            )}
          </div>
        )}

        {rounds.length > 1 && (
          <p className="text-xs text-muted">
            진행한 라운드: {rounds.map((r) => (r.kind === "main" ? "1라운드" : `결선 ${r.round_no - 1}`)).join(" · ")}
          </p>
        )}
      </section>

      {/* 결과 보기 */}
      {showResults && standings?.status === "final" && (
        <section className="space-y-3 sm:space-y-4">
          <p className="eyebrow">RESULTS</p>
          <h2 className="h2 -mt-2">결과</h2>
          {await Promise.all(
            standings.placements.map(async (p) => {
              const comments = await getMessagesFor(id, p.memberId);
              return (
                <div key={p.memberId} className={`card ${p.rank === 1 ? "card-glow" : ""}`}>
                  <p className="h2 flex flex-wrap items-center gap-x-2">
                    <RankIcon rank={p.rank} /> {p.rank}등 · {nameOf(p.memberId)}
                  </p>
                  <ul className="mt-4 grid gap-2.5 sm:mt-5 sm:grid-cols-2 sm:gap-3">
                    {comments.map((c, i) => (
                      <li key={i} className="quote">
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            }),
          )}
          <p className="text-xs text-muted">1~3등이 받은 롤링페이퍼예요. 작성자 정보 없이 무작위 순서로 보여요.</p>
        </section>
      )}

      {/* 위험 영역: 투표 삭제 */}
      <section className="border-t border-white/5 pt-5 sm:pt-6">
        <p className="mb-3 text-xs font-bold tracking-[0.16em] text-muted">DANGER ZONE</p>
        <DeletePoll pollId={id} title={poll.title} hasData={poll.status !== "draft"} />
      </section>
    </div>
  );
}
