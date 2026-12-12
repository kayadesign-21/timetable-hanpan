"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// 반영 중일 때만 몇 초마다 화면 데이터를 다시 불러온다
export function AutoRefresh({ active, everyMs = 2000 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs, router]);
  return null;
}
