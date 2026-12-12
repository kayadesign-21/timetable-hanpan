import "server-only";

import { createClient } from "@/lib/supabase/server";

export type CalendarStatus =
  | "not_connected"
  | "connected"
  | "needs_reconnect"
  | "disconnected";

export const CALENDAR_STATUS_LABEL: Record<CalendarStatus, string> = {
  not_connected: "미연동",
  connected: "연결됨",
  needs_reconnect: "재연결 필요",
  disconnected: "미연동",
};

// 로그인한 보호자의 캘린더 연결 상태 (RLS가 본인 것만 돌려준다)
export async function getCalendarConnection() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("calendar_connections")
    .select("status, calendar_id, connected_at")
    .maybeSingle();
  return {
    status: (data?.status ?? "not_connected") as CalendarStatus,
    hasCalendar: Boolean(data?.calendar_id),
  };
}

export type SyncSummary = {
  pending: number; // 대기 + 반영 중
  synced: number;
  failed: number;
  total: number;
};

// 내 회차의 Google 반영 상태 개수 (RLS가 본인 것만 센다)
export async function getSyncSummary(): Promise<SyncSummary> {
  const supabase = await createClient();
  const count = async (statuses: string[]) => {
    const { count } = await supabase
      .from("calendar_syncs")
      .select("session_id", { count: "exact", head: true })
      .in("status", statuses);
    return count ?? 0;
  };
  const [pending, synced, failed] = await Promise.all([
    count(["pending", "syncing"]),
    count(["synced"]),
    count(["failed"]),
  ]);
  return { pending, synced, failed, total: pending + synced + failed };
}

// "반영 중 N/M" · "실패 N개" · "반영 완료"
export function syncLabel(s: SyncSummary) {
  if (s.pending > 0) return `반영 중 ${s.synced}/${s.total}`;
  if (s.failed > 0) return `실패 ${s.failed}개`;
  if (s.total === 0) return "반영할 일정 없음";
  return "반영 완료";
}
