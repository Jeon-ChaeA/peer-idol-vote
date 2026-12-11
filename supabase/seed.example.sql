-- 첫 마스터 계정 등록 (0001_init.sql 실행 후 한 번만)
-- 이메일은 반드시 소문자로 넣어 주세요.
insert into public.members (email, name, role)
values ('your-email@example.com', '전채아', 'master');

-- 이후 직원 등록은 사이트의 [관리 → 직원 관리]에서 하면 됩니다.
