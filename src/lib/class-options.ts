// 수업 입력에 쓰는 값들. 서버와 브라우저 양쪽에서 쓴다.

export type ClassKind = "regular" | "special" | "after_school";

export const CLASS_KINDS: { value: ClassKind; label: string }[] = [
  { value: "regular", label: "정규" },
  { value: "special", label: "특강" },
  { value: "after_school", label: "방과후" },
];

// 1 = 월요일 … 7 = 일요일 (ISO)
export const WEEKDAYS = [
  { value: 1, label: "월" },
  { value: 2, label: "화" },
  { value: 3, label: "수" },
  { value: 4, label: "목" },
  { value: 5, label: "금" },
  { value: 6, label: "토" },
  { value: 7, label: "일" },
];

export const HOURS = Array.from({ length: 24 }, (_, h) =>
  String(h).padStart(2, "0"),
);
// 시각은 10분 단위 (D10)
export const MINUTES = ["00", "10", "20", "30", "40", "50"];

export type RuleInput = { weekday: number; start: string; end: string }; // "HH:MM"

// YYYY-MM-DD의 ISO 요일(1=월 … 7=일). 시간대와 무관하게 계산한다.
function isoWeekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 7 : day;
}

function nextDay(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

// 개강일~종강일 사이에 만들어질 회차 수와 첫·마지막 날짜 (DB 함수와 같은 규칙)
export function previewSessions(start: string, end: string, rules: RuleInput[]) {
  let count = 0;
  let first: string | null = null;
  let last: string | null = null;
  if (!start || !end || end < start || rules.length === 0) {
    return { count, first, last };
  }
  const perWeekday = new Map<number, number>();
  for (const r of rules) {
    perWeekday.set(r.weekday, (perWeekday.get(r.weekday) ?? 0) + 1);
  }
  for (let d = start; d <= end; d = nextDay(d)) {
    const n = perWeekday.get(isoWeekday(d)) ?? 0;
    if (n > 0) {
      count += n;
      first ??= d;
      last = d;
    }
  }
  return { count, first, last };
}
