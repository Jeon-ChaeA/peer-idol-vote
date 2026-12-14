-- 0006: 직원 이메일 인증번호 로그인
-- 인증번호 원문은 저장하지 않고 HMAC만 저장. 10분 만료, 5회 틀리면 무효.
create table public.email_codes (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.members(id) on delete cascade,
  code_hash   text not null,
  expires_at  timestamptz not null,
  attempts    int not null default 0,
  created_at  timestamptz not null default now()
);
create index email_codes_member_idx on public.email_codes (member_id, created_at desc);

alter table public.email_codes enable row level security;
revoke all on public.email_codes from anon, authenticated;
grant all on public.email_codes to service_role;
