-- 0004: 롤링페이퍼 + 최애 3픽
-- 1라운드: 본인을 뺀 모든 활성 직원에게 롤링페이퍼 메시지를 쓰고, 그중 최애 3명을 고른다(픽에는 이유 없음).
-- 결선: 동점자 중 1명만 고른다(메시지 없음).
-- 결과 공유 시 모든 직원이 자기에게 온 메시지를 본다. 순위(1~3등)는 픽으로만 정한다.

-- 픽(ballots)은 더 이상 코멘트를 갖지 않는다
alter table public.ballots alter column comment_ciphertext drop not null;

-- 롤링페이퍼 메시지 (작성자 ID 없음, 작성 시각 없음 — 의도된 설계)
create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  round_id         uuid not null references public.rounds(id) on delete cascade,
  recipient_id     uuid not null references public.members(id),
  body_ciphertext  text not null
);
create index messages_round_idx on public.messages (round_id);
create index messages_recipient_idx on public.messages (recipient_id);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant all on public.messages to service_role;

drop function if exists public.submit_votes(uuid, uuid, uuid[], text[]);

create or replace function public.submit_votes(
  p_round_id              uuid,
  p_voter_id              uuid,
  p_nominee_ids           uuid[],
  p_recipient_ids         uuid[],
  p_message_ciphertexts   text[]
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_round     rounds%rowtype;
  v_status    text;
  v_required  int;
  v_others    int;
  v_n         int := coalesce(array_length(p_nominee_ids, 1), 0);
  v_m         int := coalesce(array_length(p_recipient_ids, 1), 0);
  v_id        uuid;
begin
  select * into v_round from rounds where id = p_round_id for share;
  if not found or v_round.status <> 'open' then
    raise exception 'ROUND_CLOSED';
  end if;

  select status into v_status from polls where id = v_round.poll_id;
  if v_status <> 'voting' then
    raise exception 'ROUND_CLOSED';
  end if;

  if not exists (select 1 from members where id = p_voter_id and active) then
    raise exception 'NOT_ALLOWED';
  end if;

  select count(*) into v_others from members where active and id <> p_voter_id;

  if v_round.kind = 'runoff' then
    v_required := 1;
    if v_m <> 0 then
      raise exception 'WRONG_MESSAGES';
    end if;
  else
    v_required := least(3, v_others);
    -- 롤링페이퍼: 본인을 뺀 활성 직원 전원에게 정확히 한 번씩
    if v_m <> v_others
       or coalesce(array_length(p_message_ciphertexts, 1), 0) <> v_m
       or (select count(distinct x) from unnest(p_recipient_ids) as x) <> v_m
       or exists (
         select 1 from unnest(p_recipient_ids) as r(id)
         where r.id = p_voter_id or not exists (select 1 from members m where m.id = r.id and m.active)
       ) then
      raise exception 'WRONG_MESSAGES';
    end if;
  end if;

  if v_n <> v_required then
    raise exception 'WRONG_COUNT';
  end if;

  if (select count(distinct x) from unnest(p_nominee_ids) as x) <> v_n then
    raise exception 'DUPLICATE_NOMINEE';
  end if;

  foreach v_id in array p_nominee_ids loop
    if v_id = p_voter_id then
      raise exception 'SELF_VOTE';
    end if;
    if not exists (select 1 from members where id = v_id and active) then
      raise exception 'INVALID_NOMINEE';
    end if;
    if v_round.candidate_ids is not null and not (v_id = any (v_round.candidate_ids)) then
      raise exception 'INVALID_NOMINEE';
    end if;
  end loop;

  begin
    insert into participations (round_id, member_id) values (p_round_id, p_voter_id);
  exception when unique_violation then
    raise exception 'ALREADY_VOTED';
  end;

  insert into ballots (round_id, nominee_id)
  select p_round_id, n from unnest(p_nominee_ids) as t(n);

  if v_m > 0 then
    insert into messages (round_id, recipient_id, body_ciphertext)
    select p_round_id, r, c from unnest(p_recipient_ids, p_message_ciphertexts) as t(r, c);
  end if;
end;
$$;

-- 라운드 마감: 픽과 메시지를 모두 새 id·무작위 순서로 다시 기록해 작성자와의 연결을 끊는다
create or replace function public.close_round(p_round_id uuid) returns void
language plpgsql
set search_path = public
as $$
begin
  update rounds set status = 'closed' where id = p_round_id and status = 'open';
  if not found then
    raise exception 'ROUND_NOT_OPEN';
  end if;

  create temporary table _shuffled_b on commit drop as
    select nominee_id, comment_ciphertext from ballots where round_id = p_round_id;
  delete from ballots where round_id = p_round_id;
  insert into ballots (round_id, nominee_id, comment_ciphertext)
    select p_round_id, nominee_id, comment_ciphertext from _shuffled_b order by random();

  create temporary table _shuffled_m on commit drop as
    select recipient_id, body_ciphertext from messages where round_id = p_round_id;
  delete from messages where round_id = p_round_id;
  insert into messages (round_id, recipient_id, body_ciphertext)
    select p_round_id, recipient_id, body_ciphertext from _shuffled_m order by random();

  update polls set status = 'closed'
   where id = (select poll_id from rounds where id = p_round_id);
end;
$$;

revoke all on function public.submit_votes(uuid, uuid, uuid[], uuid[], text[]) from public, anon, authenticated;
grant execute on function public.submit_votes(uuid, uuid, uuid[], uuid[], text[]) to service_role;
revoke all on function public.close_round(uuid) from public, anon, authenticated;
grant execute on function public.close_round(uuid) to service_role;
