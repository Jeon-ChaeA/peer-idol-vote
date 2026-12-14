import type { Metadata } from "next";
import { Suspense } from "react";
import { getMemberByToken } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { PersonalView } from "@/components/personal-view";

export const metadata: Metadata = {
  title: APP_NAME,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PersonalLinkPage({ params }: PageProps<"/v/[token]">) {
  return (
    <main className="page">
      <Suspense fallback={<div className="card h-72 animate-pulse" />}>
        <ByToken params={params} />
      </Suspense>
    </main>
  );
}

async function ByToken({ params }: { params: PageProps<"/v/[token]">["params"] }) {
  const { token } = await params;
  return <PersonalView me={await getMemberByToken(token)} token={token} />;
}
