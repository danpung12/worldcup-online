import { GoogleAnalytics } from "@next/third-parties/google";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "픽온(PickOn) — 함께 고르는 이상형 월드컵",
  description:
    "Pick Online, 픽온. 혼자 또는 친구들과 함께 취향을 고르는 실시간 이상형 월드컵.",
  icons: { icon: "/pickon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Providers>{children}</Providers>
        {/* 개발 및 미리보기 방문이 픽온 운영 통계에 포함되지 않도록 한다. */}
        {process.env.VERCEL_ENV === "production" && (
          <GoogleAnalytics gaId="G-B3LP2HZ0NK" />
        )}
      </body>
    </html>
  );
}
