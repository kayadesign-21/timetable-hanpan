"use server";

import { redirect } from "next/navigation";
import { getChild } from "@/lib/children";
import { createClient } from "@/lib/supabase/server";
import {
  isValidDate,
  oneYearAfter,
  withGwaWa,
  type TermKind,
} from "@/lib/terms";

export type NewTermState = {
  error?: string;
  values?: { kind: string; name: string; start: string; end: string };
};

// 기간 만들기(S3). 겹침·1년 제한은 DB 제약으로도 한 번 더 막는다(D07).
export async function createTerm(
  _prev: NewTermState,
  formData: FormData,
): Promise<NewTermState> {
  const childId = String(formData.get("childId") ?? "");
  const values = {
    kind: String(formData.get("kind") ?? ""),
    name: String(formData.get("name") ?? "").trim(),
    start: String(formData.get("start") ?? ""),
    end: String(formData.get("end") ?? ""),
  };
  const fail = (error: string): NewTermState => ({ error, values });

  // 내 자녀인지 확인 (RLS가 남의 자녀는 돌려주지 않는다)
  const child = await getChild(childId);
  if (!child) return fail("자녀를 찾을 수 없습니다.");

  if (values.kind !== "vacation" && values.kind !== "semester") {
    return fail("유형(방학/학기)을 골라 주세요.");
  }
  if (!values.name) return fail("이름을 입력해 주세요.");
  if (!isValidDate(values.start) || !isValidDate(values.end)) {
    return fail("시작일과 종료일을 입력해 주세요.");
  }
  if (values.end < values.start) {
    return fail("종료일이 시작일보다 앞설 수 없습니다.");
  }
  if (values.end >= oneYearAfter(values.start)) {
    return fail("기간은 최대 1년까지 만들 수 있습니다.");
  }

  const supabase = await createClient();

  // 같은 자녀의 다른 기간과 겹치는지 (양끝 포함)
  const { data: overlaps } = await supabase
    .from("terms")
    .select("name")
    .eq("child_id", childId)
    .lte("start_date", values.end)
    .gte("end_date", values.start)
    .order("start_date")
    .limit(1);
  if (overlaps && overlaps.length > 0) {
    return fail(`${withGwaWa(overlaps[0].name)} 날짜가 겹칩니다.`);
  }

  const { data, error } = await supabase
    .from("terms")
    .insert({
      child_id: childId,
      kind: values.kind as TermKind,
      name: values.name,
      start_date: values.start,
      end_date: values.end,
    })
    .select("id")
    .single();

  if (error || !data) {
    // 23P01: 동시에 저장되어 DB의 겹침 금지 제약에 걸린 경우
    if (error?.code === "23P01") {
      return fail("다른 기간과 날짜가 겹칩니다.");
    }
    return fail("저장하지 못했습니다. 다시 시도해 주세요.");
  }

  redirect(`/timetable?child=${childId}&term=${data.id}`);
}
