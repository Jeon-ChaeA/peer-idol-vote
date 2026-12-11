import { Suspense } from "react";
import { getCurrentMember } from "@/lib/auth";
import { hasParticipated, listMembers, listVotingPolls } from "@/lib/data";
import { VoteForm } from "./vote-form";

export default function VotePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">투표하기</h1>
      <Suspense fallback={<div className="card h-64 animate-pulse" />}>
        <VoteList />
      </Suspense>
    </main>
  );
}

async function VoteList() {
  const me = await getCurrentMember();
  if (!me) {
    return <p className="card text-sm">등록된 직원만 이용할 수 있어요. 마스터에게 등록을 요청해 주세요.</p>;
  }

  const voting = await listVotingPolls();
  if (voting.length === 0) {
    return <p className="card text-center text-muted">지금 진행 중인 투표가 없어요.</p>;
  }

  const members = await listMembers(true);

  return (
    <div className="space-y-6">
      {await Promise.all(
        voting.map(async ({ poll, round }) => {
          const done = await hasParticipated(round.id, me.id);
          const pool = round.candidate_ids
            ? members.filter((m) => round.candidate_ids!.includes(m.id))
            : members;
          const options = pool.filter((m) => m.id !== me.id).map((m) => ({ id: m.id, name: m.name }));

          return (
            <section key={round.id} className="card">
              <div className="mb-4 flex items-center gap-2">
                <h2 className="text-lg font-semibold">{poll.title}</h2>
                {round.kind === "runoff" && <span className="badge bg-amber-100 text-amber-800">결선투표</span>}
              </div>
              {round.kind === "runoff" && (
                <p className="mb-4 text-sm text-muted">
                  1등이 동점이라 결선을 진행해요. 아래 후보 중 한 명을 골라 주세요.
                </p>
              )}
              {done ? (
                <p className="rounded-xl bg-brand-soft px-4 py-6 text-center font-semibold text-brand">
                  이미 참여했어요. 결과 발표를 기다려 주세요 💜
                </p>
              ) : options.length === 0 ? (
                <p className="text-sm text-muted">선택할 수 있는 동료가 없어요.</p>
              ) : (
                <VoteForm roundId={round.id} options={options} />
              )}
            </section>
          );
        }),
      )}
    </div>
  );
}
