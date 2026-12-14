// 비밀번호 해시 (scrypt). 형식: scrypt$<N>$<salt b64>$<hash b64>
// scripts/set-password.mjs도 같은 형식을 쓴다 — 바꿀 때 함께 바꿀 것.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384;
const KEYLEN = 32;

function derive(password: string, salt: Buffer, n: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFC"), salt, KEYLEN, { N: n, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N);
  return `scrypt$${N}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [algo, nStr, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !nStr || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await derive(password, Buffer.from(saltB64, "base64"), Number(nStr));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const PASSWORD_MIN = 8;
