// 날짜 계산. 날짜는 "YYYY-MM-DD" 문자열로 다루고, 시간대는 Asia/Seoul이다 (R1).
// 서버와 브라우저 양쪽에서 쓴다.

export const TIME_ZONE = "Asia/Seoul";

function toUtc(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date: string, days: number) {
  const t = toUtc(date);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

// ISO 요일: 1 = 월요일 … 7 = 일요일
export function isoWeekday(date: string) {
  const day = toUtc(date).getUTCDay();
  return day === 0 ? 7 : day;
}

// 그 날짜가 속한 주의 월요일 (주는 월요일 시작)
export function mondayOf(date: string) {
  return addDays(date, 1 - isoWeekday(date));
}

export function daysBetween(from: string, to: string) {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

// "1/4"처럼 월/일
export function formatMonthDay(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}`;
}

// 서울 기준 오늘
export function todayInSeoul(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

// 서울 기준 그 시각의 날짜와 "HH:MM"
export function seoulDateTime(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}
