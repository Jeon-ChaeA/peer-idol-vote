-- 0002: 직원은 로그인 없이 "개인별 투표 링크"로 참여
-- 링크 토큰 = 본인 확인 수단 (UUID v4 두 개를 이어 붙인 64자 hex, 약 244비트 난수)

alter table public.members
  add column vote_token text not null
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

alter table public.members
  add constraint members_vote_token_key unique (vote_token);

-- 마스터만 메일 로그인을 쓰므로 직원 이메일은 선택 항목으로
alter table public.members alter column email drop not null;

grant all on all tables in schema public to service_role;
