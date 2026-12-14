import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/lib/password.ts";

test("해시한 비밀번호는 맞으면 통과, 틀리면 실패", async () => {
  const h = await hashPassword("seabury-2026!");
  assert.match(h, /^scrypt\$16384\$/);
  assert.equal(await verifyPassword("seabury-2026!", h), true);
  assert.equal(await verifyPassword("seabury-2026", h), false);
});

test("같은 비밀번호도 매번 다른 해시(솔트)", async () => {
  assert.notEqual(await hashPassword("abcdefgh"), await hashPassword("abcdefgh"));
});

test("비밀번호가 없거나 형식이 틀리면 실패", async () => {
  assert.equal(await verifyPassword("x", null), false);
  assert.equal(await verifyPassword("x", "plain$text"), false);
});

test("한글 자모 조합 차이(NFC/NFD)도 같은 비밀번호로 인정", async () => {
  const h = await hashPassword("비밀번호123".normalize("NFD"));
  assert.equal(await verifyPassword("비밀번호123".normalize("NFC"), h), true);
});
