import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { APP_NAME, COMPANY } from "@/lib/brand";

// SMTP로 메일 발송. 회사 메일 서버, Gmail(앱 비밀번호), Resend SMTP 등 어떤 SMTP든 쓸 수 있다.
// 필요한 환경변수: SMTP_HOST, SMTP_PORT(기본 587), SMTP_USER, SMTP_PASS, MAIL_FROM, MAIL_FROM_NAME(선택)

export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transport: Transporter | null = null;

function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      // Gmail 앱 비밀번호는 "abcd efgh ijkl mnop"처럼 띄어 써서 주므로 공백을 뺀다
      auth: { user: process.env.SMTP_USER, pass: (process.env.SMTP_PASS ?? "").replace(/\s+/g, "") },
    });
  }
  return transport;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendCodeMail(to: string, name: string, code: string): Promise<void> {
  const from = (process.env.MAIL_FROM || process.env.SMTP_USER!).replace(/^.*<|>.*$/g, "").trim();
  const fromName = (process.env.MAIL_FROM_NAME || APP_NAME).replace(/["\r\n]/g, "");
  await getTransport().sendMail({
    from: `"${fromName}" <${from}>`,
    to,
    subject: `[${APP_NAME}] 인증번호 ${code}`,
    text: `${name}님, ${APP_NAME} 인증번호는 ${code} 입니다.\n10분 안에 입력해 주세요. 본인이 요청하지 않았다면 이 메일은 무시해도 돼요.\n\n${COMPANY}`,
    html: `<div style="font-family:Pretendard,-apple-system,'Malgun Gothic',sans-serif;background:#0a0a0f;padding:32px;color:#fff">
  <div style="max-width:420px;margin:0 auto;background:#14141c;border:1px solid rgba(100,160,255,.15);border-radius:16px;padding:28px">
    <p style="margin:0;color:#ee765e;font-size:12px;font-weight:700;letter-spacing:.18em">VERIFICATION</p>
    <h1 style="margin:8px 0 0;font-size:20px">${escape(APP_NAME)}</h1>
    <p style="color:#c9d0dc;font-size:14px;line-height:1.6">${escape(name)}님, 아래 인증번호를 10분 안에 입력해 주세요.</p>
    <p style="font-size:34px;font-weight:800;letter-spacing:.3em;margin:20px 0;color:#fff">${code}</p>
    <p style="color:#9ca3af;font-size:12px;line-height:1.6">본인이 요청하지 않았다면 이 메일은 무시해도 돼요.<br>${escape(COMPANY)}</p>
  </div>
</div>`,
  });
}
