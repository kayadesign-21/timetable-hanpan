import "server-only";

import { createClient } from "@supabase/supabase-js";

// 서버 전용 Supabase 클라이언트(service role). RLS를 건너뛰므로
// 캘린더 토큰처럼 브라우저가 절대 다뤄선 안 되는 데이터에만 쓴다.
// 키는 .env.local의 SUPABASE_SERVICE_ROLE_KEY(Supabase "secret" 키)에서 읽는다.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY가 설정되지 않았습니다.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
