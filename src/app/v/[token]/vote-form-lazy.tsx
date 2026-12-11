"use client";

import dynamic from "next/dynamic";

// 임시 저장(localStorage)을 첫 렌더부터 읽기 위해 브라우저에서만 그린다
export const VoteFormLazy = dynamic(() => import("./vote-form").then((m) => m.VoteForm), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-xl bg-white/[0.03]" />,
});
