import "server-only";

import { CLASS_KINDS, type ClassKind } from "@/lib/class-options";
import { CALENDAR_TIME_ZONE } from "@/lib/google-calendar";
import { createAdminClient } from "@/lib/supabase/admin";

// Google 캘린더 반영(S7). 쓰기는 서버(service role)만 한다.
// - 이벤트 ID는 회차 ID에서 만든 고정값이라 같은 회차를 다시 보내도 하나만 생긴다 (R4)
// - 알림은 10분 전 팝업 하나 (R6)
// - 일시 오류(네트워크, 429, 5xx)는 같은 요청 안에서 최대 3번 다시 시도한다 (D18)

type Admin = ReturnType<typeof createAdminClient>;

const RETRY_DELAYS_MS = [500, 1000, 2000];
const PAGE_SIZE = 1000;

// Google 이벤트 ID는 base32hex(0-9, a-v) 문자만 쓸 수 있다. UUID의 16진수는 그 안에 든다.
export function eventIdForSession(sessionId: string) {
  return sessionId.replace(/-/g, "").toLowerCase();
}

class ReconnectNeeded extends Error {}

async function getAccessToken(admin: Admin, guardianId: string) {
  const { data } = await admin
    .from("calendar_tokens")
    .select("refresh_token")
    .eq("guardian_id", guardianId)
    .maybeSingle();
  if (!data) throw new ReconnectNeeded("no token");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: data.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  // 권한 철회·만료(테스트 앱은 7일)면 재연결이 필요하다 (D19)
  if (res.status === 400 || res.status === 401) throw new ReconnectNeeded("token");
  if (!res.ok) throw new Error(`token refresh failed: ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

type SessionForSync = {
  id: string;
  starts_at: string;
  ends_at: string;
  version: number;
  classes: {
    name: string;
    kind: ClassKind;
    institution: string | null;
    location: string | null;
    terms: { children: { nickname: string; guardian_id: string } };
  };
};

const SESSION_SELECT =
  "id, starts_at, ends_at, version, classes!inner(name, kind, institution, location, terms!inner(children!inner(nickname, guardian_id)))";

// 보호자의 모든 자녀의, 지금 이후 시작하는 예정 회차 (D18: 지난 회차는 보내지 않는다)
async function listUpcomingSessions(admin: Admin, guardianId: string) {
  const now = new Date().toISOString();
  const rows: SessionForSync[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await admin
      .from("sessions")
      .select(SESSION_SELECT)
      .eq("classes.terms.children.guardian_id", guardianId)
      .eq("status", "scheduled")
      .gte("starts_at", now)
      .order("starts_at")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as SessionForSync[]));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

// 연결 직후: 반영할 회차를 "대기"로 올려 둔다. 화면이 바로 "반영 중 0/M"을 보여줄 수 있다.
// force = 캘린더를 새로 만든 경우. 이미 반영한 회차도 모두 다시 만든다 (D19).
export async function queueUpcomingSessions(guardianId: string, force: boolean) {
  const admin = createAdminClient();

  // 지난번에 중간에 멈춘 "반영 중"은 다시 대기로
  await admin
    .from("calendar_syncs")
    .update({ status: "pending" })
    .eq("guardian_id", guardianId)
    .eq("status", "syncing");

  const sessions = await listUpcomingSessions(admin, guardianId);
  const { data: existing } = await admin
    .from("calendar_syncs")
    .select("session_id, status, synced_version")
    .eq("guardian_id", guardianId);
  const done = new Map(
    (existing ?? [])
      .filter((r) => r.status === "synced")
      .map((r) => [r.session_id, r.synced_version]),
  );

  const toQueue = sessions
    .filter((s) => force || done.get(s.id) !== s.version)
    .map((s) => ({
      session_id: s.id,
      guardian_id: guardianId,
      google_event_id: eventIdForSession(s.id),
      status: "pending" as const,
      last_error: null,
      updated_at: new Date().toISOString(),
    }));

  for (let i = 0; i < toQueue.length; i += PAGE_SIZE) {
    const { error } = await admin
      .from("calendar_syncs")
      .upsert(toQueue.slice(i, i + PAGE_SIZE), { onConflict: "session_id" });
    if (error) throw error;
  }
  return toQueue.length;
}

function kindLabel(kind: ClassKind) {
  return CLASS_KINDS.find((k) => k.value === kind)?.label ?? kind;
}

// 이벤트 모양 (D17): 제목 [자녀 별명] 수업명, 설명에 유형·기관, 장소 칸에 장소
function eventBody(s: SessionForSync) {
  const c = s.classes;
  const description = [
    `유형: ${kindLabel(c.kind)}`,
    c.institution ? `기관: ${c.institution}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    summary: `[${c.terms.children.nickname}] ${c.name}`,
    description,
    location: c.location ?? undefined,
    start: { dateTime: s.starts_at, timeZone: CALENDAR_TIME_ZONE },
    end: { dateTime: s.ends_at, timeZone: CALENDAR_TIME_ZONE },
    status: "confirmed",
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 10 }] },
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isTemporary(status: number, body: string) {
  return (
    status === 429 ||
    status >= 500 ||
    (status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(body))
  );
}

async function googleFetch(url: string, init: RequestInit) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok) return { ok: true as const, status: res.status };
      const body = await res.text();
      if (!isTemporary(res.status, body) || attempt >= RETRY_DELAYS_MS.length) {
        return { ok: false as const, status: res.status, body };
      }
    } catch (e) {
      if (attempt >= RETRY_DELAYS_MS.length) {
        return { ok: false as const, status: 0, body: String(e) };
      }
    }
    await sleep(RETRY_DELAYS_MS[attempt]);
  }
}

// 고정 ID로 만들고, 이미 있으면(409) 같은 ID를 덮어쓴다 → 일정이 둘이 되지 않는다
async function upsertEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  body: ReturnType<typeof eventBody>,
) {
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
  const inserted = await googleFetch(base, {
    method: "POST",
    headers,
    body: JSON.stringify({ id: eventId, ...body }),
  });
  if (inserted.ok || inserted.status !== 409) return inserted;
  return googleFetch(`${base}/${eventId}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
}

async function markNeedsReconnect(admin: Admin, guardianId: string) {
  await admin
    .from("calendar_connections")
    .update({ status: "needs_reconnect", updated_at: new Date().toISOString() })
    .eq("guardian_id", guardianId);
}

// 대기 중인 회차를 하나씩 Google에 보낸다. 연결 직후 after()에서 부른다.
export async function processPendingSyncs(guardianId: string) {
  const admin = createAdminClient();

  const { data: conn } = await admin
    .from("calendar_connections")
    .select("calendar_id, status")
    .eq("guardian_id", guardianId)
    .maybeSingle();
  if (!conn?.calendar_id || conn.status !== "connected") return;

  let accessToken: string;
  try {
    accessToken = await getAccessToken(admin, guardianId);
  } catch (e) {
    if (e instanceof ReconnectNeeded) await markNeedsReconnect(admin, guardianId);
    else console.error("calendar sync: token error", e instanceof Error ? e.message : e);
    return;
  }

  const { data: pending } = await admin
    .from("calendar_syncs")
    .select("session_id, google_event_id, attempts")
    .eq("guardian_id", guardianId)
    .eq("status", "pending");
  if (!pending || pending.length === 0) return;

  // 회차 내용(제목·시각)을 한 번에 불러 둔다
  const sessions = new Map(
    (await listUpcomingSessions(admin, guardianId)).map((s) => [s.id, s]),
  );

  for (const row of pending) {
    const session = sessions.get(row.session_id);
    if (!session) {
      // 그사이 지났거나 예정 상태가 아니게 된 회차는 보내지 않는다
      await admin.from("calendar_syncs").delete().eq("session_id", row.session_id);
      continue;
    }

    await admin
      .from("calendar_syncs")
      .update({ status: "syncing", updated_at: new Date().toISOString() })
      .eq("session_id", row.session_id);

    const result = await upsertEvent(
      accessToken,
      conn.calendar_id,
      row.google_event_id,
      eventBody(session),
    );
    const now = new Date().toISOString();

    if (result.ok) {
      await admin
        .from("calendar_syncs")
        .update({
          status: "synced",
          synced_version: session.version,
          attempts: row.attempts + 1,
          last_error: null,
          last_synced_at: now,
          updated_at: now,
        })
        .eq("session_id", row.session_id);
      continue;
    }

    // 캘린더가 지워졌거나 권한이 끊겼으면 멈추고 재연결을 요청한다 (D19)
    if (result.status === 401 || result.status === 404 || result.status === 410) {
      await admin
        .from("calendar_syncs")
        .update({ status: "pending", updated_at: now })
        .eq("session_id", row.session_id);
      await markNeedsReconnect(admin, guardianId);
      return;
    }

    await admin
      .from("calendar_syncs")
      .update({
        status: "failed",
        attempts: row.attempts + 1,
        last_error: `HTTP ${result.status}`,
        updated_at: now,
      })
      .eq("session_id", row.session_id);
  }
}

// 수업을 저장한 직후(S8): 캘린더가 연결되어 있으면 새 회차를 S7과 같은 방식으로 바로 반영한다.
// 연결되어 있지 않으면 아무것도 하지 않는다. 시간표는 연결과 관계없이 쓸 수 있다.
export async function queueAfterSave(guardianId: string) {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("calendar_connections")
    .select("status, calendar_id")
    .eq("guardian_id", guardianId)
    .maybeSingle();
  if (conn?.status !== "connected" || !conn.calendar_id) return false;
  // 이미 반영한 회차는 건너뛰므로 새 회차만 대기로 올라간다
  await queueUpcomingSessions(guardianId, false);
  return true;
}
