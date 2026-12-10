import { Suspense } from "react";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

// Supabase 연결 상태를 확인하는 화면 (/status)
export default function StatusPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-2xl font-bold">연결 상태</h1>
      <Suspense fallback={<p className="text-zinc-500">확인하는 중…</p>}>
        <SupabaseStatus />
      </Suspense>
    </main>
  );
}

async function SupabaseStatus() {
  await connection(); // 접속할 때마다 새로 확인합니다.

  if (!isSupabaseConfigured) {
    return (
      <p className="text-amber-600">Supabase 환경 변수가 아직 설정되지 않았어요.</p>
    );
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("children")
    .select("id", { count: "exact", head: true });

  if (error) {
    return (
      <p className="text-amber-600">
        연결은 됐지만 테이블을 찾지 못했어요. 마이그레이션을 실행해 주세요. ({error.message})
      </p>
    );
  }
  return <p className="text-green-600">Supabase에 연결됐고 테이블도 준비됐어요.</p>;
}
