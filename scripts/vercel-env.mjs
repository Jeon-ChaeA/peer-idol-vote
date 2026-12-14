// .env.local의 값을 Vercel 프로젝트(Production)에 그대로 옮긴다.
// 값은 화면에 찍지 않고 표준 입력으로만 넘긴다.
// 사용법: npx vercel link 를 한 번 한 뒤 `npm run vercel-env`
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const KEYS = [
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "COMMENT_ENCRYPTION_KEY",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "MAIL_FROM",
  "MAIL_FROM_NAME",
];

if (!existsSync(".vercel/project.json")) {
  console.error("먼저 `npx vercel link`로 이 폴더를 Vercel 프로젝트에 연결해 주세요.");
  process.exit(1);
}
if (!existsSync(".env.local")) {
  console.error(".env.local 파일이 없어요. 프로젝트 폴더에서 실행했는지 확인해 주세요.");
  process.exit(1);
}

const env = {};
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}

const shell = process.platform === "win32";
let failed = 0;
for (const key of KEYS) {
  const value = env[key];
  if (!value) {
    console.log(`- ${key}: .env.local에 없어서 건너뜀`);
    continue;
  }
  // 이미 있으면 지우고 다시 넣는다 (없으면 실패해도 무시)
  spawnSync("npx", ["vercel", "env", "rm", key, "production", "--yes"], { stdio: "ignore", shell });
  const r = spawnSync("npx", ["vercel", "env", "add", key, "production"], {
    input: value,
    stdio: ["pipe", "ignore", "pipe"],
    shell,
  });
  if (r.status === 0) {
    console.log(`✓ ${key} (${value.length}자)`);
  } else {
    failed++;
    console.log(`✗ ${key}: ${String(r.stderr ?? "").split("\n").find((l) => l.trim()) ?? "실패"}`);
  }
}
console.log(failed ? `\n${failed}개 실패했어요. 위 메시지를 확인해 주세요.` : "\n완료! 이제 `npx vercel --prod`로 다시 배포하면 적용돼요.");
process.exit(failed ? 1 : 0);
