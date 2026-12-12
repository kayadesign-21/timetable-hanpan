import "server-only";

import type { ClassKind } from "@/lib/class-options";
import {
  addDays,
  daysBetween,
  isoWeekday,
  mondayOf,
  seoulDateTime,
} from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { Term } from "@/lib/terms";

// D09: 오늘이 속한 기간 → 없으면 오늘 이후 가장 가까운 기간 → 없으면 가장 최근에 끝난 기간
export function pickDefaultTerm(terms: Term[], today: string): Term | null {
  const current = terms.find(
    (t) => t.start_date <= today && today <= t.end_date,
  );
  if (current) return current;
  const future = terms
    .filter((t) => t.start_date > today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (future.length > 0) return future[0];
  const past = terms
    .filter((t) => t.end_date < today)
    .sort((a, b) => b.end_date.localeCompare(a.end_date));
  return past[0] ?? null;
}

// 기간의 첫 주·마지막 주 월요일
export function termWeeks(term: Term) {
  return { first: mondayOf(term.start_date), last: mondayOf(term.end_date) };
}

// D09: 원하는 주(없으면 오늘이 속한 주)를 월요일로 맞추고, 기간 밖이면 기간 첫 주.
// 주소로 기간 밖 주를 넣으면 가장 가까운 기간 안의 주로 맞춘다.
export function pickWeek(term: Term, today: string, requested?: string) {
  const { first, last } = termWeeks(term);
  if (requested) {
    const monday = mondayOf(requested);
    if (monday < first) return first;
    if (monday > last) return last;
    return monday;
  }
  const monday = mondayOf(today);
  return monday < first || monday > last ? first : monday;
}

// 기간 시작일이 든 주가 1주차
export function weekNumber(term: Term, weekMonday: string) {
  return daysBetween(termWeeks(term).first, weekMonday) / 7 + 1;
}

export type WeekBlock = {
  id: string;
  name: string;
  kind: ClassKind;
  status: "scheduled" | "cancelled";
  sync: "pending" | "syncing" | "synced" | "failed" | null; // Google 반영 상태
  weekday: number; // 1 = 월 … 7 = 일
  start: string; // "HH:MM" (서울)
  end: string;
};

type SessionRow = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: "scheduled" | "cancelled" | "deleted";
  classes: { name: string; kind: ClassKind } | null;
  calendar_syncs: { status: WeekBlock["sync"] } | { status: WeekBlock["sync"] }[] | null;
};

// 그 주·그 기간의 실제 회차 (삭제 회차 제외, R2). RLS가 내 회차만 돌려준다.
export async function listWeekBlocks(
  termId: string,
  weekMonday: string,
): Promise<WeekBlock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select(
      "id, starts_at, ends_at, status, classes!inner(name, kind, term_id), calendar_syncs(status)",
    )
    .eq("classes.term_id", termId)
    .gte("starts_at", `${weekMonday}T00:00:00+09:00`)
    .lt("starts_at", `${addDays(weekMonday, 7)}T00:00:00+09:00`)
    .neq("status", "deleted")
    .order("starts_at");
  if (error) throw error;

  return ((data ?? []) as unknown as SessionRow[]).flatMap((s) => {
    if (!s.classes || s.status === "deleted") return [];
    const start = seoulDateTime(s.starts_at);
    const end = seoulDateTime(s.ends_at);
    return [
      {
        id: s.id,
        name: s.classes.name,
        kind: s.classes.kind,
        status: s.status,
        sync: (Array.isArray(s.calendar_syncs)
          ? s.calendar_syncs[0]?.status
          : s.calendar_syncs?.status) ?? null,
        weekday: isoWeekday(start.date),
        start: start.time,
        // 자정을 넘기는 회차는 그날 끝(24:00)까지만 그린다
        end: end.date === start.date ? end.time : "24:00",
      },
    ];
  });
}
