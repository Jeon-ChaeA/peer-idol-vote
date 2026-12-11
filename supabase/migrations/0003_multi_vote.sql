-- 0003: 한 사람이 1라운드에서 동료 3명을 뽑는다 (각자 이유 작성, 3표 모두 같은 1표 가치)
-- 결선투표는 그대로 1명만 뽑는다.
-- 활성 직원이 적어 3명을 고를 수 없으면 (본인 제외 인원)만큼만 뽑는다.

drop function if exists public.submit_vote(uuid, uuid, uuid, text);

create or replace function public.submit_votes(
  p_round_id             uuid,
  p_voter_id             uuid,
  p_nominee_ids          uuid[],
  p_comment_ciphertexts  text[]
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_round     rounds%rowtype;
  v_status    text;
  v_required  int;
  v_n         int := coalesce(array_length(p_nominee_ids, 1), 0);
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

  -- 뽑아야 하는 인원
  if v_round.kind = 'runoff' then
    v_required := 1;
  else
    select least(3, count(*)) into v_required from members where active and id <> p_voter_id;
  end if;

  if v_n <> v_required or coalesce(array_length(p_comment_ciphertexts, 1), 0) <> v_n then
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

  insert into ballots (round_id, nominee_id, comment_ciphertext)
  select p_round_id, n, c from unnest(p_nominee_ids, p_comment_ciphertexts) as t(n, c);
end;
$$;

revoke all on function public.submit_votes(uuid, uuid, uuid[], text[]) from public, anon, authenticated;
grant execute on function public.submit_votes(uuid, uuid, uuid[], text[]) to service_role;
