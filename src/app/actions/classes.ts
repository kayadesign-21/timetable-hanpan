"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  CLASS_KINDS,
  HOURS,
  MINUTES,
  type RuleInput,
} from "@/lib/class-options";
import { processPendingSyncs, queueAfterSave } from "@/lib/calendar-sync";
import { createClient, getCurrentGuardian } from "@/lib/supabase/server";
import { formatDate, getTerm, isValidDate } from "@/lib/terms";

export type ClassFormValues = {
  repeat: "weekly" | "once"; // 반복 / 하루 (S10)
  date: string; // 하루일 때의 날짜
  name: string;
  kind: string;
  institution: string;
  location: string;
  start: string;
  end: string;
  rules: RuleInput[];
};

export type NewClassState = { error?: string; values?: ClassFormValues };

function readTime(
  h: FormDataEntryValue | undefined,
  m: FormDataEntryValue | undefined,
) {
  const hh = String(h ?? "");
  const mm = String(m ?? "");
  // 10분 단위가 아닌 값은 받지 않는다 (D10)
  if (!HOURS.includes(hh) || !MINUTES.includes(mm)) return null;
  return `${hh}:${mm}`;
}

// 수업 저장(S4): 수업·규칙·회차를 DB 함수 하나로 함께 저장한다 (D11).
export async function createClass(
  _prev: NewClassState,
  formData: FormData,
): Promise<NewClassState> {
  const termId = String(formData.get("termId") ?? "");
  const weekdays = formData.getAll("weekday");
  const startH = formData.getAll("startH");
  const startM = formData.getAll("startM");
  const endH = formData.getAll("endH");
  const endM = formData.getAll("endM");

  const rules: RuleInput[] = [];
  let badTime = false;
  for (let i = 0; i < weekdays.length; i++) {
    const start = readTime(startH[i], startM[i]);
    const end = readTime(endH[i], endM[i]);
    if (!start || !end) badTime = true;
    rules.push({
      weekday: Number(weekdays[i]),
      start: start ?? "",
      end: end ?? "",
    });
  }

  const repeat = formData.get("repeat") === "once" ? "once" : "weekly";
  const values: ClassFormValues = {
    repeat,
    date: String(formData.get("date") ?? ""),
    name: String(formData.get("name") ?? "").trim(),
    kind: String(formData.get("kind") ?? ""),
    institution: String(formData.get("institution") ?? "").trim(),
    location: String(formData.get("location") ?? "").trim(),
    start: String(formData.get("start") ?? ""),
    end: String(formData.get("end") ?? ""),
    rules,
  };
  const fail = (error: string): NewClassState => ({ error, values });

  // 내 자녀의 기간인지 확인 (RLS가 남의 기간은 돌려주지 않는다)
  const term = /^[0-9a-f-]{36}$/i.test(termId) ? await getTerm(termId) : null;
  if (!term) return fail("기간을 찾을 수 없습니다.");

  if (!values.name) return fail("수업명을 입력해 주세요.");
  if (!CLASS_KINDS.some((k) => k.value === values.kind)) {
    return fail("유형(정규/특강/방과후)을 골라 주세요.");
  }

  // 하루짜리 일정(S10): 날짜 1개와 시각 1쌍. 수업의 개강·종강일 = 그 날짜.
  if (repeat === "once") {
    // 하루 모드에는 요일 칸이 없으므로 시각을 직접 읽는다
    const start = readTime(startH[0], startM[0]);
    const end = readTime(endH[0], endM[0]);
    values.rules = [{ weekday: 0, start: start ?? "", end: end ?? "" }];
    if (!isValidDate(values.date)) return fail("날짜를 입력해 주세요.");
    if (values.date < term.start_date || values.date > term.end_date) {
      return fail(
        `날짜는 기간(${formatDate(term.start_date)} ~ ${formatDate(term.end_date)}) 안이어야 합니다.`,
      );
    }
    if (!start || !end) return fail("시각은 10분 단위로 골라 주세요.");
    if (end <= start) return fail("종료 시각은 시작 시각보다 늦어야 합니다.");
    return save(
      term,
      { ...values, start: values.date, end: values.date },
      [{ single_date: values.date, start_time: start, end_time: end }],
      fail,
    );
  }

  if (rules.length === 0) return fail("요일을 1개 이상 추가해 주세요.");
  if (
    rules.some(
      (r) => !Number.isInteger(r.weekday) || r.weekday < 1 || r.weekday > 7,
    )
  ) {
    return fail("요일을 골라 주세요.");
  }
  if (badTime) return fail("시각은 10분 단위로 골라 주세요.");
  if (rules.some((r) => r.end <= r.start)) {
    return fail("종료 시각은 시작 시각보다 늦어야 합니다.");
  }
  // 같은 요일 행끼리 시간이 겹치면 같은 수업이 두 번 잡히므로 막는다
  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      const a = rules[i];
      const b = rules[j];
      if (a.weekday === b.weekday && a.start < b.end && b.start < a.end) {
        return fail("같은 요일의 시간이 겹칩니다.");
      }
    }
  }
  if (!isValidDate(values.start) || !isValidDate(values.end)) {
    return fail("개강일과 종강일을 입력해 주세요.");
  }
  if (values.end < values.start) {
    return fail("종강일이 개강일보다 앞설 수 없습니다.");
  }
  if (values.start < term.start_date || values.end > term.end_date) {
    return fail(
      `개강일·종강일은 기간(${formatDate(term.start_date)} ~ ${formatDate(term.end_date)}) 안이어야 합니다.`,
    );
  }

  return save(
    term,
    values,
    rules.map((r) => ({
      weekday: r.weekday,
      start_time: r.start,
      end_time: r.end,
    })),
    fail,
  );
}

type RpcRule =
  | { weekday: number; start_time: string; end_time: string }
  | { single_date: string; start_time: string; end_time: string };

async function save(
  term: { id: string; child_id: string },
  values: ClassFormValues,
  rpcRules: RpcRule[],
  fail: (error: string) => NewClassState,
): Promise<NewClassState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_class_with_sessions", {
    p_term_id: term.id,
    p_name: values.name,
    p_kind: values.kind,
    p_institution: values.institution,
    p_location: values.location,
    p_start_date: values.start,
    p_end_date: values.end,
    p_rules: rpcRules,
  });

  if (error || !data) {
    return fail("저장하지 못했습니다. 다시 시도해 주세요.");
  }

  const { session_count } = data as { session_count: number };

  // 캘린더가 연결되어 있으면 새 회차를 바로 반영한다 (S8, D18).
  // 반영이 실패해도 수업 저장은 이미 끝났으므로 화면 이동을 막지 않는다.
  const guardian = await getCurrentGuardian();
  if (guardian) {
    try {
      if (await queueAfterSave(guardian.id)) {
        after(() => processPendingSyncs(guardian.id));
      }
    } catch (e) {
      console.error(
        "calendar queue failed:",
        e instanceof Error ? e.message : e,
      );
    }
  }

  redirect(
    `/timetable?child=${term.child_id}&term=${term.id}&created=${session_count}`,
  );
}
