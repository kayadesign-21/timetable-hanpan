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
