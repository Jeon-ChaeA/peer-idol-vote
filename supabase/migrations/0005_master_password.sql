-- 0005: 마스터 로그인을 이메일 + 비밀번호로 (Supabase Auth 메일 로그인 대신)
-- 형식: scrypt$<N>$<salt base64>$<hash base64>  (src/lib/password.ts, scripts/set-password.mjs)
alter table public.members add column password_hash text;
grant all on public.members to service_role;
