"use server";

import { redirect } from "next/navigation";
import { colorForOrder } from "@/lib/children";
import { createClient, getCurrentGuardian } from "@/lib/supabase/server";

export type NewChildState = { error?: string; nickname?: string };

// 자녀 추가(S2). 색과 순서는 서버가 정한다(D06).
export async function createChild(
  _prev: NewChildState,
  formData: FormData,
): Promise<NewChildState> {
  const guardian = await getCurrentGuardian();
  if (!guardian) redirect("/login");

  const nickname = String(formData.get("nickname") ?? "").trim();
  if (!nickname) {
    return { error: "별명을 입력해 주세요.", nickname };
  }

  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("children")
    .select("id", { count: "exact", head: true });
  if (countError) {
    return { error: "저장하지 못했습니다. 다시 시도해 주세요.", nickname };
  }

  const sortOrder = count ?? 0;
  const { data, error } = await supabase
    .from("children")
    .insert({
      guardian_id: guardian.id,
      nickname,
      color: colorForOrder(sortOrder),
      sort_order: sortOrder,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "저장하지 못했습니다. 다시 시도해 주세요.", nickname };
  }

  // S2에는 아직 기간 표가 없으므로 새 자녀는 항상 기간 만들기로 간다.
  redirect(`/children/${data.id}/terms/new`);
}
