-- 동료들의 우상 (peer-idol-vote) — 초기 스키마
-- Supabase SQL Editor에 그대로 붙여 넣어 한 번 실행하세요.
--
-- 보안 원칙
-- 1. 모든 테이블에 RLS를 켜고 정책을 하나도 만들지 않는다.
--    → 브라우저(anon/authenticated)는 어떤 테이블도 직접 읽거나 쓸 수 없다.
--    → 모든 데이터 접근은 Next.js 서버가 secret key로만 한다.
-- 2. "누가 투표했는가"(participations)와 "무엇을 투표했는가"(ballots)를 분리 저장한다.
--    ballots에는 투표자 ID도, 제출 시각도 없다.
-- 3. 라운드를 마감할 때 ballots를 무작위 순서로 다시 써서
--    저장 순서·트랜잭션 정보로 participations와 짝지을 수 없게 한다.


-- ─────────────────────────────────────────── 직원
create table public.members (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(email)),
  name        text not null check (length(trim(name)) > 0),
  role        text not null default 'member' check (role in ('master', 'member')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────── 투표
create table public.polls (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (length(trim(title)) > 0),
  status        text not null default 'draft'
                check (status in ('draft', 'voting', 'closed', 'published')),
  tie_accepted  boolean not null default false,   -- 마스터가 "동점 그대로 확정"을 누르면 true
  created_at    timestamptz not null default now(),
  published_at  timestamptz
);

-- 라운드: 1라운드(main) + 필요하면 결선(runoff) 여러 번
create table public.rounds (
  id              uuid primary key default gen_random_uuid(),
  poll_id         uuid not null references public.polls(id) on delete cascade,
  round_no        int  not null,
  kind            text not null check (kind in ('main', 'runoff')),
  status          text not null default 'open' check (status in ('open', 'closed')),
  candidate_ids   uuid[],                -- null이면 활성 직원 전체가 후보
  eligible_count  int  not null,         -- 라운드 시작 시점의 투표 가능 인원(참여율 분모)
  unique (poll_id, round_no)
);
create unique index rounds_one_open_per_poll on public.rounds (poll_id) where status = 'open';

-- 누가 참여했는가 (중복 투표 방지 전용 — 무엇을 골랐는지는 없음)
create table public.participations (
  round_id   uuid not null references public.rounds(id) on delete cascade,
  member_id  uuid not null references public.members(id),
  primary key (round_id, member_id)
);

-- 무엇이 투표되었는가 (투표자 ID 없음, 제출 시각 없음 — 의도된 설계)
create table public.ballots (
  id                  uuid primary key default gen_random_uuid(),
  round_id            uuid not null references public.rounds(id) on delete cascade,
  nominee_id          uuid not null references public.members(id),
  comment_ciphertext  text not null       -- AES-256-GCM, 서버에서만 복호화
);
create index ballots_round_idx on public.ballots (round_id);
create index ballots_nominee_idx on public.ballots (nominee_id);

-- 결과 전송 시점에 확정된 순위
create table public.results (
  poll_id    uuid not null references public.polls(id) on delete cascade,
  member_id  uuid not null references public.members(id),
  rank       int  not null check (rank between 1 and 3),
  primary key (poll_id, member_id)
);

-- 사이트 알림
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.members(id) on delete cascade,
  kind        text not null,
  poll_id     uuid references public.polls(id) on delete cascade,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index notifications_member_idx on public.notifications (member_id, read_at);

-- ─────────────────────────────────────────── RLS: 전부 잠금
alter table public.members        enable row level security;
alter table public.polls          enable row level security;
alter table public.rounds         enable row level security;
alter table public.participations enable row level security;
alter table public.ballots        enable row level security;
alter table public.results        enable row level security;
alter table public.notifications  enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- 서버(secret key = service_role)만 접근 가능
-- ("Grant API access to new tables automatically"를 끈 프로젝트에서도 동작하도록 명시)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;

-- ─────────────────────────────────────────── 투표 제출 (원자적 처리)
create or replace function public.submit_vote(
  p_round_id            uuid,
  p_voter_id            uuid,
  p_nominee_id          uuid,
  p_comment_ciphertext  text
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_round rounds%rowtype;
  v_poll_status text;
begin
  select * into v_round from rounds where id = p_round_id for share;
  if not found or v_round.status <> 'open' then
    raise exception 'ROUND_CLOSED';
  end if;

  select status into v_poll_status from polls where id = v_round.poll_id;
  if v_poll_status <> 'voting' then
    raise exception 'ROUND_CLOSED';
  end if;

  if not exists (select 1 from members where id = p_voter_id and active) then
    raise exception 'NOT_ALLOWED';
  end if;

  if p_nominee_id = p_voter_id then
    raise exception 'SELF_VOTE';
  end if;

  if not exists (select 1 from members where id = p_nominee_id and active) then
    raise exception 'INVALID_NOMINEE';
  end if;

  if v_round.candidate_ids is not null and not (p_nominee_id = any (v_round.candidate_ids)) then
    raise exception 'INVALID_NOMINEE';
  end if;

  begin
    insert into participations (round_id, member_id) values (p_round_id, p_voter_id);
  exception when unique_violation then
    raise exception 'ALREADY_VOTED';
  end;

  insert into ballots (round_id, nominee_id, comment_ciphertext)
  values (p_round_id, p_nominee_id, p_comment_ciphertext);
end;
$$;

-- ─────────────────────────────────────────── 라운드 마감 + 투표함 섞기
create or replace function public.close_round(p_round_id uuid) returns void
language plpgsql
set search_path = public
as $$
begin
  update rounds set status = 'closed' where id = p_round_id and status = 'open';
  if not found then
    raise exception 'ROUND_NOT_OPEN';
  end if;

  -- 투표함을 무작위 순서로 다시 기록: 새 id, 같은 트랜잭션, 무작위 물리 순서
  create temporary table _shuffled on commit drop as
    select nominee_id, comment_ciphertext from ballots where round_id = p_round_id;
  delete from ballots where round_id = p_round_id;
  insert into ballots (round_id, nominee_id, comment_ciphertext)
    select p_round_id, nominee_id, comment_ciphertext from _shuffled order by random();

  update polls set status = 'closed'
   where id = (select poll_id from rounds where id = p_round_id);
end;
$$;

revoke all on function public.submit_vote(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.close_round(uuid) from public, anon, authenticated;
grant execute on function public.submit_vote(uuid, uuid, uuid, text) to service_role;
grant execute on function public.close_round(uuid) to service_role;
