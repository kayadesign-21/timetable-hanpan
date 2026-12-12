import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import {
  CALENDAR_STATUS_LABEL,
  getCalendarConnection,
  getSyncSummary,
  syncLabel,
} from "@/lib/calendar-connection";
import { listChildren } from "@/lib/children";
import { addDays, formatMonthDay, todayInSeoul } from "@/lib/dates";
import { formatDate, isValidDate, listTerms } from "@/lib/terms";
import {
  listWeekBlocks,
  pickDefaultTerm,
  pickWeek,
  termWeeks,
  weekNumber,
} from "@/lib/timetable";
import { WeekGrid } from "./week-grid";

// S5. 이번 주 시간표. 주소에 값이 없으면 D09 기본값으로 채운다.
export default function TimetablePage({
  searchParams,
}: PageProps<"/timetable">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-4 sm:p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <Timetable searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const UUID_RE = /^[0-9a-f-]{36}$/i;
const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

const buttonClass =
  "rounded border border-zinc-400 px-3 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800";
const disabledClass =
  "rounded border border-zinc-200 px-3 py-1 text-sm text-zinc-400";

async function Timetable({
  searchParams,
}: {
  searchParams: PageProps<"/timetable">["searchParams"];
}) {
  const sp = await searchParams;
  const childParam = one(sp.child);
  const termParam = one(sp.term);
  const weekParam = one(sp.week);
  const created = one(sp.created);

  // 자녀: 주소의 자녀(내 자녀여야 함) → 없으면 처음 등록한 자녀 (D09, S12 전까지)
  const children = await listChildren();
  if (children.length === 0) redirect("/children/new");
  let child = children[0];
  if (childParam) {
    const found = UUID_RE.test(childParam)
      ? children.find((c) => c.id === childParam)
      : undefined;
    if (!found) notFound();
    child = found;
  }

  const terms = await listTerms(child.id);
  if (terms.length === 0) {
    return (
      <>
        <ChildTitle nickname={child.nickname} color={child.color} />
        <p className="mt-4 text-sm text-zinc-600">아직 기간이 없어요.</p>
        <p className="mt-4">
          <Link href={`/children/${child.id}/terms/new`} className={buttonClass}>
            기간 만들기
          </Link>
        </p>
      </>
    );
  }

  // 기간: 주소의 기간(이 자녀의 기간이어야 함) → 없으면 D09 순서
  const today = todayInSeoul();
  let term = pickDefaultTerm(terms, today)!;
  if (termParam) {
    const found = terms.find((t) => t.id === termParam);
    if (!found) notFound();
    term = found;
  }

  // 주: 기간 안의 주만 (D09)
  const week = pickWeek(
    term,
    today,
    weekParam && isValidDate(weekParam) ? weekParam : undefined,
  );

  // 주소를 실제로 보여주는 값으로 맞춘다
  if (childParam !== child.id || termParam !== term.id || weekParam !== week) {
    const q = new URLSearchParams({ child: child.id, term: term.id, week });
    if (created) q.set("created", created);
    redirect(`/timetable?${q}`);
  }

  const [blocks, calendar, sync] = await Promise.all([
    listWeekBlocks(term.id, week),
    getCalendarConnection(),
    getSyncSummary(),
  ]);
  const calendarConnected = calendar.status === "connected";
  const { first, last } = termWeeks(term);
  const href = (w: string) =>
    `/timetable?child=${child.id}&term=${term.id}&week=${w}`;

  return (
    <>
      <p data-testid="calendar-line" className="mb-3 text-sm text-zinc-600">
        캘린더: {CALENDAR_STATUS_LABEL[calendar.status]}
        {calendarConnected && (
          <>
            {" · "}
            <span data-testid="sync-status">{syncLabel(sync)}</span>
            <AutoRefresh active={sync.pending > 0} />
          </>
        )}
        {!calendarConnected && (
          <>
            {" · "}
            <Link href="/settings/calendar" className="underline">
              {calendar.status === "needs_reconnect" ? "다시 연결하기" : "연결하기"}
            </Link>
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <ChildTitle nickname={child.nickname} color={child.color} />
          <p className="text-sm text-zinc-600">
            {term.name} ({formatDate(term.start_date)} ~{" "}
            {formatDate(term.end_date)})
          </p>
        </div>
        <Link href={`/classes/new?term=${term.id}`} className={buttonClass}>
          수업 추가
        </Link>
      </div>

      {created && /^\d+$/.test(created) && (
        <p
          role="status"
          className="mt-3 rounded bg-green-50 p-3 text-sm text-green-800"
        >
          회차 {created}개 생성
        </p>
      )}

      <div className="mt-4 flex items-center justify-between gap-2">
        {week > first ? (
          <Link href={href(addDays(week, -7))} className={buttonClass}>
            이전 주
          </Link>
        ) : (
          <span aria-disabled="true" className={disabledClass}>
            이전 주
          </span>
        )}
        <p className="text-center text-sm font-medium">
          <span data-testid="week-number">{weekNumber(term, week)}주차</span>{" "}
          <span className="text-zinc-600">
            ({formatMonthDay(week)} ~ {formatMonthDay(addDays(week, 6))})
          </span>
        </p>
        {week < last ? (
          <Link href={href(addDays(week, 7))} className={buttonClass}>
            다음 주
          </Link>
        ) : (
          <span aria-disabled="true" className={disabledClass}>
            다음 주
          </span>
        )}
      </div>

      {blocks.length === 0 && (
        <p className="mt-4 rounded border border-dashed border-zinc-400 p-4 text-center text-sm text-zinc-600">
          이번 주에는 수업이 없어요.{" "}
          <Link href={`/classes/new?term=${term.id}`} className="underline">
            수업 추가
          </Link>
        </p>
      )}

      <WeekGrid
        weekMonday={week}
        blocks={blocks}
        today={today}
        showSync={calendarConnected}
      />
    </>
  );
}

function ChildTitle({ nickname, color }: { nickname: string; color: string }) {
  return (
    <h1 className="flex items-center gap-2 text-xl font-bold">
      <span
        aria-hidden
        className="inline-block h-3 w-3 rounded-full"
        style={{ backgroundColor: color }}
      />
      {nickname}
    </h1>
  );
}
