#!/usr/bin/env node
// 메일 발송 설정 확인: npm run test-mail -- 받는주소@example.com
import { readFileSync } from "node:fs";
import nodemailer from "nodemailer";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}
const { SMTP_HOST, SMTP_PORT = "587", SMTP_USER, SMTP_PASS, MAIL_FROM, MAIL_FROM_NAME } = process.env;
const to = process.argv[2];
if (!to) {
  console.error("받을 주소를 넣어 주세요: npm run test-mail -- name@example.com");
  process.exit(1);
}
if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
  console.error(".env.local에 SMTP_HOST, SMTP_USER, SMTP_PASS가 있어야 해요.");
  process.exit(1);
}
const port = Number(SMTP_PORT);
const t = nodemailer.createTransport({
  host: SMTP_HOST,
  port,
  secure: port === 465,
  auth: { user: SMTP_USER, pass: SMTP_PASS.replace(/\s+/g, "") },
});
try {
  await t.verify();
  console.log("SMTP 로그인 성공");
  const from = (MAIL_FROM || SMTP_USER).trim();
  await t.sendMail({
    from: `"${MAIL_FROM_NAME || "Thank-you Note"}" <${from}>`,
    to,
    subject: "[Thank-you Note] 메일 발송 테스트",
    text: "메일 발송 설정이 잘 되었어요. 이 메일은 무시해도 돼요.",
  });
  console.log(`${to}로 테스트 메일을 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.`);
} catch (e) {
  console.error("실패:", e.code ?? "", e.response ?? e.message);
  if (String(e.response ?? e.message).includes("535")) {
    console.error("→ 아이디/비밀번호가 거부됐어요. Gmail이라면 계정 비밀번호가 아니라 '앱 비밀번호'를 넣어야 해요.");
  }
  process.exit(1);
}
