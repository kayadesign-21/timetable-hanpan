import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "학원 시간표 한판뜨기",
  description: "학원에 방과후에 특강까지. 이번 주 시간표, 한판에 정리하자!",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
