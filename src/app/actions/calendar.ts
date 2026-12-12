"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { CALENDAR_STATE_COOKIE, buildConsentUrl } from "@/lib/google-calendar";
import { getCurrentGuardian } from "@/lib/supabase/server";

// "Google 캘린더 연결": 로그인과 별도인 동의 화면으로 보낸다 (D04)
export async function startCalendarConnect() {
  const guardian = await getCurrentGuardian();
  if (!guardian) redirect("/login");

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  // 다른 사이트가 콜백을 위조하지 못하게 state를 쿠키와 맞춰 본다
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(CALENDAR_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/settings/calendar",
    maxAge: 600,
  });

  redirect(buildConsentUrl({ origin, state, loginHint: guardian.email }));
}
