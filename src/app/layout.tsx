import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { getCurrentGuardian } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "학원 시간표 한판뜨기",
  description: "학원에 방과후에 특강까지. 이번 주 시간표, 한판에 정리하자!",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <UserBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}

// 로그인했으면 화면 위쪽에 이메일과 로그아웃 버튼을 보여준다(S1).
async function UserBar() {
  const guardian = await getCurrentGuardian();
  if (!guardian) return null;
  return (
    <header className="flex items-center justify-end gap-3 border-b border-zinc-300 px-4 py-2 text-sm">
      <span data-testid="guardian-email">{guardian.email}</span>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded border border-zinc-400 px-2 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          로그아웃
        </button>
      </form>
    </header>
  );
}
