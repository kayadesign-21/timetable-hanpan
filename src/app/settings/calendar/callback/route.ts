import { cookies } from "next/headers";
import { NextResponse, after, type NextRequest } from "next/server";
import { processPendingSyncs, queueUpcomingSessions } from "@/lib/calendar-sync";
import {
  CALENDAR_SCOPE,
  CALENDAR_STATE_COOKIE,
  calendarExists,
  createCalendar,
  exchangeCode,
} from "@/lib/google-calendar";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentGuardian } from "@/lib/supabase/server";

// 캘린더 동의 후 돌아오는 곳(화면 없음).
// 갱신 토큰은 서버 전용 표에만 저장하고 브라우저로는 보내지 않는다 (R7).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const back = (result: string) =>
    NextResponse.redirect(`${origin}/settings/calendar?result=${result}`);

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(CALENDAR_STATE_COOKIE)?.value;
  cookieStore.delete({ name: CALENDAR_STATE_COOKIE, path: "/settings/calendar" });

  // 동의 화면에서 취소
  if (searchParams.get("error")) return back("denied");

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!code || !state || !expectedState || state !== expectedState) {
    return back("denied");
  }

  const guardian = await getCurrentGuardian();
  if (!guardian) return NextResponse.redirect(`${origin}/login`);

  try {
    const token = await exchangeCode(code, origin);
    // 범위를 빼고 동의했거나 갱신 토큰이 없으면 연결하지 않는다
    if (!token.scope.split(" ").includes(CALENDAR_SCOPE) || !token.refresh_token) {
      return back("denied");
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("calendar_connections")
      .select("calendar_id")
      .eq("guardian_id", guardian.id)
      .maybeSingle();

    // 이미 캘린더가 있고 살아 있으면 새로 만들지 않는다 (D17)
    let calendarId = existing?.calendar_id ?? null;
    let newCalendar = false;
    if (!calendarId || !(await calendarExists(token.access_token, calendarId))) {
      calendarId = await createCalendar(token.access_token);
      newCalendar = true;
    }

    const now = new Date().toISOString();
    const { error: tokenError } = await admin.from("calendar_tokens").upsert({
      guardian_id: guardian.id,
      refresh_token: token.refresh_token,
      scope: token.scope,
      updated_at: now,
    });
    if (tokenError) throw tokenError;

    const { error: connError } = await admin.from("calendar_connections").upsert({
      guardian_id: guardian.id,
      calendar_id: calendarId,
      status: "connected",
      connected_at: now,
      updated_at: now,
    });
    if (connError) throw connError;

    // 연결 직후 모든 자녀의 앞으로의 회차를 반영한다 (D18).
    // 대기 목록은 지금 만들고, Google로 보내는 일은 응답을 보낸 뒤에 한다.
    await queueUpcomingSessions(guardian.id, newCalendar);
    after(() => processPendingSyncs(guardian.id));

    return back("connected");
  } catch (e) {
    // 토큰 값이 로그에 남지 않도록 메시지만 남긴다
    console.error("calendar connect failed:", e instanceof Error ? e.message : e);
    return back("failed");
  }
}
