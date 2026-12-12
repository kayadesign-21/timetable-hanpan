import Link from "next/link";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import {
  CALENDAR_STATUS_LABEL,
  getCalendarConnection,
  getSyncSummary,
  syncLabel,
} from "@/lib/calendar-connection";
import { CALENDAR_NAME } from "@/lib/google-calendar";
import { ConnectButton } from "./connect-button";

// S6. 캘린더 설정
export default function CalendarSettingsPage({
  searchParams,
}: PageProps<"/settings/calendar">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <h1 className="text-xl font-bold">캘린더 설정</h1>
      <Suspense fallback={<p className="mt-4 text-sm">불러오는 중…</p>}>
        <CalendarSettings searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-sm">
        <Link href="/timetable" className="underline">
          시간표로 돌아가기
        </Link>
      </p>
    </main>
  );
}

const RESULT_MESSAGE: Record<string, { text: string; error: boolean }> = {
  connected: { text: "Google 캘린더를 연결했습니다.", error: false },
  denied: { text: "연결되지 않았습니다. 다시 시도해 주세요.", error: true },
  failed: { text: "연결 중 문제가 생겼습니다. 다시 시도해 주세요.", error: true },
};

async function CalendarSettings({
  searchParams,
}: {
  searchParams: PageProps<"/settings/calendar">["searchParams"];
}) {
  const { result } = await searchParams;
  const message =
    typeof result === "string" ? RESULT_MESSAGE[result] : undefined;
  const [{ status, hasCalendar }, sync] = await Promise.all([
    getCalendarConnection(),
    getSyncSummary(),
  ]);
  const connected = status === "connected";

  return (
    <>
      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={`mt-4 rounded p-3 text-sm ${
            message.error ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"
          }`}
        >
          {message.text}
        </p>
      )}

      <p className="mt-4">
        상태:{" "}
        <strong data-testid="calendar-status">
          {CALENDAR_STATUS_LABEL[status]}
        </strong>
      </p>
      {connected && hasCalendar && (
        <>
          <p className="mt-1 text-sm text-zinc-600">
            연결된 캘린더: {CALENDAR_NAME}
          </p>
          <p className="mt-3">
            일정 반영: <strong data-testid="sync-status">{syncLabel(sync)}</strong>
          </p>
          <AutoRefresh active={sync.pending > 0} />
        </>
      )}
      {status === "needs_reconnect" && (
        <p className="mt-1 text-sm text-zinc-600">
          Google 권한이 끊겼어요. 다시 연결해 주세요.
        </p>
      )}

      {connected && (
        <div className="mt-6 text-sm text-zinc-600">
          <p className="mb-2">
            일정이 보이지 않거나 다른 Google 계정으로 바꾸려면 다시 연결하세요.
          </p>
          <ConnectButton label="다시 연결" />
        </div>
      )}

      {!connected && (
        <div className="mt-4">
          <p className="mb-3 text-sm text-zinc-600">
            내 Google 계정에 &ldquo;{CALENDAR_NAME}&rdquo; 캘린더를 하나 만들고,
            그 캘린더만 다룹니다.
          </p>
          <ConnectButton
            label={
              status === "needs_reconnect"
                ? "Google 캘린더 다시 연결"
                : "Google 캘린더 연결"
            }
          />
        </div>
      )}
    </>
  );
}
