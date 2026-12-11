import "server-only";

import { createClient } from "@/lib/supabase/server";

export type TermKind = "vacation" | "semester";

export const TERM_KIND_LABEL: Record<TermKind, string> = {
  vacation: "방학",
  semester: "학기",
};

export type Term = {
  id: string;
  child_id: string;
  kind: TermKind;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
};

const TERM_COLUMNS = "id, child_id, kind, name, start_date, end_date";

// 자녀의 기간 목록(시작일 순). RLS가 내 자녀의 기간만 돌려준다.
export async function listTerms(childId: string): Promise<Term[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("terms")
    .select(TERM_COLUMNS)
    .eq("child_id", childId)
    .order("start_date", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// 기간 1개. 내 자녀의 기간이 아니거나 없으면 null.
export async function getTerm(termId: string): Promise<Term | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("terms")
    .select(TERM_COLUMNS)
    .eq("id", termId)
    .maybeSingle();
  return data;
}

// --- 날짜 계산(시간대와 무관하게 YYYY-MM-DD 문자열로 다룬다) ---

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDate(value: string) {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d
  );
}

// 시작일로부터 1년 뒤 날짜(이 날짜보다 앞서야 1년 이내). DB 제약과 같은 기준.
export function oneYearAfter(start: string) {
  const [y, mo, d] = start.split("-").map(Number);
  const date = new Date(Date.UTC(y + 1, mo - 1, d));
  return date.toISOString().slice(0, 10);
}

export function formatDate(value: string) {
  const [y, mo, d] = value.split("-");
  return `${y}.${mo}.${d}`;
}

// 받침에 맞는 조사: "겨울방학과", "여름 방과후와"
export function withGwaWa(word: string) {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${word}(와)과`;
  return code % 28 === 0 ? `${word}와` : `${word}과`;
}
