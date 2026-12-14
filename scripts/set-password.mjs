#!/usr/bin/env node
// 마스터 비밀번호 설정 (처음 한 번, 또는 비밀번호를 잊었을 때)
// 사용: npm run set-password
// .env.local의 SUPABASE_URL / SUPABASE_SECRET_KEY로 DB에 접속해 해시만 저장한다. 비밀번호 원문은 어디에도 남지 않는다.
import { readFileSync } from "node:fs";
import { randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";

const PASSWORD_MIN = 8;
const N = 16384; // src/lib/password.ts와 같은 형식이어야 한다

function loadEnv() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {
    console.error(".env.local 파일을 찾을 수 없어요. 프로젝트 폴더에서 실행해 주세요.");
    process.exit(1);
  }
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else if (s.trim()) rl.output.write("*".repeat(s.replace(/\r?\n/g, "").length ? 1 : 0));
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

function hash(password) {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFC"), salt, 32, { N, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${N}$${salt.toString("base64")}$${key.toString("base64")}`),
    ),
  );
}

loadEnv();
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error(".env.local에 SUPABASE_URL과 SUPABASE_SECRET_KEY가 있어야 해요.");
  process.exit(1);
}
const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const email = (await ask("마스터 이메일: ")).trim().toLowerCase();
const { data: member, error } = await db
  .from("members")
  .select("id, name")
  .eq("email", email)
  .eq("role", "master")
  .maybeSingle();
if (error) {
  console.error("DB에 연결하지 못했어요. 30초 뒤 다시 시도해 주세요.", error.message);
  process.exit(1);
}
if (!member) {
  console.error("이 이메일로 등록된 마스터가 없어요.");
  process.exit(1);
}

const pw = await ask(`새 비밀번호 (${PASSWORD_MIN}자 이상): `, true);
if (pw.length < PASSWORD_MIN) {
  console.error(`비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요.`);
  process.exit(1);
}
const pw2 = await ask("한 번 더 입력: ", true);
if (pw !== pw2) {
  console.error("두 비밀번호가 달라요.");
  process.exit(1);
}

const { error: upErr } = await db.from("members").update({ password_hash: await hash(pw) }).eq("id", member.id);
if (upErr) {
  console.error("저장하지 못했어요:", upErr.message);
  process.exit(1);
}
console.log(`${member.name}님(${email})의 비밀번호를 저장했어요. 이제 /login에서 로그인할 수 있어요.`);
