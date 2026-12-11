import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// 코멘트 암호화: AES-256-GCM. 저장 형식 = "v1:" + base64(iv(12) | tag(16) | ciphertext)

function key(): Buffer {
  const raw = process.env.COMMENT_ENCRYPTION_KEY;
  const buf = raw ? Buffer.from(raw, "base64") : Buffer.alloc(0);
  if (buf.length !== 32) {
    throw new Error("COMMENT_ENCRYPTION_KEY must be 32 bytes in base64 (openssl rand -base64 32)");
  }
  return buf;
}

export function encryptComment(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return "v1:" + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function decryptComment(stored: string): string {
  if (!stored.startsWith("v1:")) throw new Error("Unknown comment format");
  const buf = Buffer.from(stored.slice(3), "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}

/** 작성 순서를 추정할 수 없도록 화면에 보여 줄 때마다 섞는다 */
export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomBytes(4).readUInt32BE(0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
