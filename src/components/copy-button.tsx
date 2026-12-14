"use client";

import { useState } from "react";
import { Check, LinkSimple } from "@phosphor-icons/react";

/** path는 "/v/..."처럼 넘기면 현재 사이트 주소를 붙여 복사한다. text는 그대로 복사. */
export function CopyButton({
  path,
  lines,
  label = "링크 복사",
  primary = false,
  fill = false,
  className = "",
}: {
  path?: string;
  lines?: { name: string; path: string }[];
  label?: string;
  primary?: boolean;
  fill?: boolean;
  className?: string;
}) {
  const [done, setDone] = useState(false);

  async function copy() {
    const origin = window.location.origin;
    const text = lines
      ? lines.map((l) => `${l.name}: ${origin}${l.path}`).join("\n")
      : `${origin}${path ?? ""}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt("아래 내용을 복사해 주세요", text);
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }

  return (
    <button type="button" onClick={copy} className={`${primary ? "btn-primary" : "btn-secondary"} btn-sm ${fill ? "w-full" : ""} ${className}`}>
      {done ? <Check size={14} weight="bold" /> : <LinkSimple size={14} weight="bold" />}
      {done ? "복사됨" : label}
    </button>
  );
}
