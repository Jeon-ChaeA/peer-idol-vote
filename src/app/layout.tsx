import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/header";
import "./globals.css";

export const metadata: Metadata = {
  title: "동료들의 우상",
  description: "동료들이 익명으로 뽑는 우리 회사의 우상",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<div className="h-14 border-b border-line bg-white" />}>
          <Header />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
