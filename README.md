# Thank-you Note · 마음을 한 장에 담아 (peer-idol-vote)

동료들이 익명으로 동료를 추천하는 투표 사이트예요. 투표마다 주제(예: "2026 올해의 동료")를 정해 여러 번 쓸 수 있어요. 직원은 첫 화면에서 **회사 이메일 → 6자리 인증번호**로 들어오고(이메일이 없는 직원은 개인 링크), 마스터는 이메일 + 비밀번호로 로그인해요.
누가 누구를 뽑았는지는 마스터를 포함해 아무도 볼 수 없고, 결과가 전송되면 1·2·3등만 자기가 받은 코멘트를 볼 수 있어요.

- 기획 명세: [`docs/SPEC.md`](docs/SPEC.md)
- 이름·문구 변경: `src/lib/brand.ts` 한 곳만 고치면 돼요
- 디자인: Seabury Solutions 홈페이지 톤(다크 배경, 코랄 `#EE765E`, 네이비 `#034181`, Pretendard)
- 스택: Next.js 16 (App Router) · Supabase (Postgres + Auth) · Tailwind CSS 4 · Vercel

## 주요 기능

| 대상 | 기능 |
|---|---|
| 직원 | 첫 화면(`/`)에서 이메일 인증번호로 로그인(30일 유지) 또는 개인 링크(`/v/…`)로 접속 → ① 본인을 뺀 모든 동료에게 롤링페이퍼 작성 → ② 최애 3명 선택(같은 1표씩) → 한 번에 제출(수정 불가, 작성 중 내용은 브라우저에 임시 저장). 결과 공유 후 나에게 온 롤링페이퍼 열람 |
| 마스터 | 이메일+비밀번호 로그인, 마스터 비밀번호 설정, 직원 명단 한 번에 붙여넣기·링크 복사(전체/개별)·링크 재발급, 투표 만들기·시작·마감, 참여율(N/M명), 결과 보기(1~3등과 그들이 받은 롤링페이퍼), 결선투표·공동 1등 확정, 결과 공유(전원에게 알림), 투표 삭제(제목 확인 후 영구 삭제) |
| 동점 | 1등 동점이면 동점자만 후보로 결선투표(1명 선택, 반복 가능). 2·3등 동점은 공동 순위 |

## 처음 설정하기

### 1. Supabase
1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만들어요 (리전: Northeast Asia (Seoul)).
2. **SQL Editor**에서 `supabase/migrations/`의 SQL을 번호 순서대로(0001 → … → 0006) 실행해요.
3. `supabase/seed.example.sql`의 이메일을 내 이메일(소문자)로 바꿔 실행해요. 첫 마스터 계정이에요.
   그다음 로컬에서 `npm run set-password`로 첫 마스터 비밀번호를 정해요(이후엔 관리 화면에서 변경).
4. **Project Settings → API Keys**에서 secret key를 복사해요.

> 무료 플랜 프로젝트는 일주일 정도 쓰지 않으면 잠들어요. 잠든 직후 첫 요청은 실패할 수 있으니 30초 뒤 다시 시도하세요.

### 2. 로컬 실행
```bash
npm install
cp .env.local.example .env.local   # 값 채우기
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # → COMMENT_ENCRYPTION_KEY
npm run set-password               # 첫 마스터 비밀번호
npm run dev                        # http://localhost:3000
```

### 3. Vercel 배포
1. [vercel.com](https://vercel.com) → **Add New → Project** → 이 GitHub 레포 선택 (Vercel GitHub 앱 설치 필요)
2. 프로젝트 **Settings → Environment Variables → Add Environment Variable → Import .env**에서
   `.env.local` 파일을 선택하고 Type은 **Secret**, Environment는 **Production**으로 저장
   (CLI를 쓸 수 있으면 `npx vercel link` 후 `npm run vercel-env`도 돼요. Windows 사용자·컴퓨터 이름에
   한글이 있으면 Vercel CLI 로그인이 실패해요)
3. `main`에 push하면 자동 배포. 함수는 서울 리전(`vercel.json`의 `icn1`)에서 돌아요.
4. `COMMENT_ENCRYPTION_KEY`는 로컬과 **같은 값**이어야 기존 롤링페이퍼를 읽을 수 있어요.

## 환경변수

| 이름 | 설명 |
|---|---|
| `SUPABASE_URL` | Supabase 프로젝트 URL |
| `SUPABASE_SECRET_KEY` | secret key (또는 legacy service_role key). **절대 공개 금지** |
| `COMMENT_ENCRYPTION_KEY` | 롤링페이퍼 암호화 + 로그인 세션·인증번호 서명 키(32바이트 base64). **잃어버리면 복구 불가** |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` `MAIL_FROM_NAME` | 직원 인증번호 메일 발송용 SMTP. 비워 두면 로컬 개발 모드에서만 인증번호를 화면에 표시(배포 환경에선 필수) |

## 익명성은 이렇게 지켜요

- **분리 저장**: 투표 참여 기록(`participations`)과 투표 내용(`ballots`)을 다른 테이블에 저장해요. 투표 내용에는 투표자 ID와 제출 시각이 없어요.
- **마감 시 섞기**: 라운드를 마감하면 투표함을 새 ID·무작위 순서로 다시 기록해서, 저장 순서로 짝을 맞출 수 없게 해요.
- **전부 잠금**: 모든 테이블에 RLS를 켜고 정책을 두지 않았어요. 브라우저는 DB를 직접 볼 수 없고, 서버만 접근해요.
- **코멘트 암호화**: AES-256-GCM으로 암호화해서 DB를 열어 봐도 읽을 수 없어요. 화면에 보여 줄 때도 순서를 섞어요.
- **노출 최소화**: 득표수는 어디에도 보여 주지 않아요. 참여율은 인원수만 보여 줘요.

## 스크립트

```bash
npm run dev     # 개발 서버
npm run build   # 프로덕션 빌드
npm run lint    # ESLint
npm test        # 순위 계산·비밀번호 테스트
npm run set-password  # 마스터 비밀번호 설정(잊었을 때도)
npm run vercel-env    # .env.local 값을 Vercel Production에 등록
```

## 폴더 구조

```
src/
  app/
    login/              로그인 (메일 링크 요청)
    auth/callback/      메일 링크 → 세션
    vote/               투표하기
    me/                 내 결과·알림
    admin/              마스터: 투표 목록, 직원 관리, 투표 상세(진행·결과)
    api/notifications/  알림 배지 폴링
  lib/
    ranking.ts          순위·결선 계산 (순수 함수)
    data.ts             DB 조회
    crypto.ts           코멘트 암호화
    auth.ts             로그인 사용자·권한 확인
  proxy.ts              세션 갱신 + 미로그인 차단
supabase/
  migrations/0001_init.sql
  seed.example.sql
tests/ranking.test.mjs
```
