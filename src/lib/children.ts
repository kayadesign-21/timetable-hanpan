import "server-only";

import { createClient } from "@/lib/supabase/server";

// 자녀 색 기본 팔레트 (D06). 등록 순서대로 쓰고, 다 쓰면 처음부터 반복한다.
export const CHILD_COLORS = [
  "#EF4444", // 빨강
  "#F59E0B", // 주황
  "#10B981", // 초록
  "#3B82F6", // 파랑
  "#8B5CF6", // 보라
  "#EC4899", // 분홍
] as const;

export function colorForOrder(sortOrder: number) {
  return CHILD_COLORS[sortOrder % CHILD_COLORS.length];
}

export type Child = {
  id: string;
  nickname: string;
  color: string;
  sort_order: number;
};

// 로그인한 보호자의 자녀 목록. RLS가 본인 자녀만 돌려준다.
export async function listChildren(): Promise<Child[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("children")
    .select("id, nickname, color, sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// 자녀 1명. 내 자녀가 아니거나 없으면 null.
export async function getChild(childId: string): Promise<Child | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("children")
    .select("id, nickname, color, sort_order")
    .eq("id", childId)
    .maybeSingle();
  return data;
}

// 로그인 후·첫 화면에서 갈 곳. 자녀가 없으면 자녀 추가, 있으면 주간 시간표(D09).
export async function homePath(
  client?: Awaited<ReturnType<typeof createClient>>,
) {
  const supabase = client ?? (await createClient());
  const { count } = await supabase
    .from("children")
    .select("id", { count: "exact", head: true });
  return count && count > 0 ? "/timetable" : "/children/new";
}
