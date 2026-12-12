import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { todayInSeoul } from "@/lib/dates";

// 사진·문자 분석 하루 횟수 (D15). S21에서 만들고 S9가 같이 쓴다.
export const DAILY_PARSE_LIMIT = 20;

// 오늘 남은 횟수 (내 기록만 RLS로 읽는다)
export async function remainingParses(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("parse_usage")
    .select("count")
    .eq("usage_date", todayInSeoul())
    .maybeSingle();
  return Math.max(0, DAILY_PARSE_LIMIT - (data?.count ?? 0));
}

// 1회 사용. 남은 횟수를 돌려주고, 이미 다 썼으면 null.
export async function consumeParse(guardianId: string): Promise<number | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("use_parse_quota", {
    p_guardian_id: guardianId,
    p_limit: DAILY_PARSE_LIMIT,
  });
  if (error) throw new Error(`parse quota failed: ${error.code}`);
  const used = data as number;
  return used < 0 ? null : DAILY_PARSE_LIMIT - used;
}
