import "server-only";

// Google 캘린더 연동(S6). 비밀값은 .env.local에서만 읽는다.
// - GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET: Google Cloud OAuth 클라이언트

// 앱이 만든 캘린더만 다루는 최소 범위 (D04)
export const CALENDAR_SCOPE =
  "https://www.googleapis.com/auth/calendar.app.created";
export const CALENDAR_NAME = "시간표 한판뜨기";
export const CALENDAR_TIME_ZONE = "Asia/Seoul";
// 동의 요청 위조 방지용 state 쿠키
export const CALENDAR_STATE_COOKIE = "calendar_oauth_state";

function clientCredentials() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) {
    throw new Error("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET이 설정되지 않았습니다.");
  }
  return { id, secret };
}

export function calendarRedirectUri(origin: string) {
  return `${origin}/settings/calendar/callback`;
}

// 로그인과 별도인 캘린더 동의 화면 주소. 갱신 토큰을 받도록 offline + consent.
export function buildConsentUrl(opts: {
  origin: string;
  state: string;
  loginHint?: string;
}) {
  const params = new URLSearchParams({
    client_id: clientCredentials().id,
    redirect_uri: calendarRedirectUri(opts.origin),
    response_type: "code",
    scope: CALENDAR_SCOPE,
    access_type: "offline",
    prompt: "consent",
    state: opts.state,
  });
  if (opts.loginHint) params.set("login_hint", opts.loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  scope: string;
  expires_in: number;
};

export async function exchangeCode(code: string, origin: string) {
  const { id, secret } = clientCredentials();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: id,
      client_secret: secret,
      redirect_uri: calendarRedirectUri(origin),
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`token exchange failed: ${res.status}`);
  return (await res.json()) as TokenResponse;
}

// 이미 있는 전용 캘린더가 살아 있는지
export async function calendarExists(accessToken: string, calendarId: string) {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (res.ok) return true;
  if (res.status === 404 || res.status === 403 || res.status === 410) return false;
  throw new Error(`calendar check failed: ${res.status}`);
}

// 전용 캘린더 1개 만들기 (D17)
export async function createCalendar(accessToken: string) {
  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ summary: CALENDAR_NAME, timeZone: CALENDAR_TIME_ZONE }),
  });
  if (!res.ok) throw new Error(`calendar create failed: ${res.status}`);
  const data = (await res.json()) as { id: string };
  return data.id;
}
