import "server-only";
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

// 마스터 로그인 세션: 서명된 쿠키 (HMAC-SHA256)
// 값 = base64url(JSON{ mid, pv, exp }) + "." + 서명
// pv = 비밀번호 해시의 지문 → 비밀번호를 바꾸면 기존 로그인은 모두 풀린다.

export const SESSION_COOKIE = "piv_master";
export const SESSION_DAYS = 7;

type Payload = { mid: string; pv: string; exp: number };

function key(): Buffer {
  const raw = process.env.COMMENT_ENCRYPTION_KEY;
  if (!raw) throw new Error("COMMENT_ENCRYPTION_KEY is required");
  // 코멘트 암호화 키에서 세션 서명용 키를 따로 파생 (같은 키를 두 용도로 직접 쓰지 않음)
  return Buffer.from(hkdfSync("sha256", Buffer.from(raw, "base64"), Buffer.alloc(0), "piv-session-v1", 32));
}

const sign = (body: string) => createHmac("sha256", key()).update(body).digest("base64url");

export function passwordVersion(passwordHash: string): string {
  return createHmac("sha256", key()).update(passwordHash).digest("base64url").slice(0, 16);
}

export function createSessionValue(memberId: string, passwordHash: string): string {
  const payload: Payload = {
    mid: memberId,
    pv: passwordVersion(passwordHash),
    exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readSessionValue(value: string | undefined): Payload | null {
  if (!value) return null;
  const [body, sig] = value.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}
