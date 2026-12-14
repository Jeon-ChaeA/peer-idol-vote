import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { APP_NAME, APP_TAGLINE, COMPANY } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_NAME} · ${APP_TAGLINE}`,
  description: APP_TAGLINE,
  robots: { index: false, follow: false },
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
        <Suspense fallback={<div className="h-16" />}>
          <Header />
        </Suspense>
        <div className="flex-1">{children}</div>
        <footer className="py-8 text-center text-xs text-white/30">
          {APP_NAME} · {COMPANY}
        </footer>
      </body>
    </html>
  );
}
