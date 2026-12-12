"use server";

import { getChild } from "@/lib/children";
import { consumeParse } from "@/lib/parse-quota";
import { extractTermsFromImage } from "@/lib/school-calendar";
import { getCurrentGuardian, createClient } from "@/lib/supabase/server";
import {
  isValidDate,
  oneYearAfter,
  withGwaWa,
  type TermKind,
} from "@/lib/terms";

// S21. 학사일정 사진 → 학기·방학 표 → 확인 후 한꺼번에 만들기

export type ImportRow = {
  kind: TermKind;
  name: string;
  start: string; // YYYY-MM-DD 또는 ""
  end: string;
  needsCheck: boolean; // 읽지 못했거나 모호한 날짜
};

export type AnalyzeState =
  | { status: "idle" }
  | { status: "error"; error: string; remaining?: number }
  | { status: "done"; rows: ImportRow[]; remaining: number };

// 브라우저가 줄여서 보낸 JPEG만 받는다 (서버 액션 기본 한도 1MB 안)
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE_CHARS = 1_000_000;

export async function analyzeSchoolCalendar(
  childId: string,
  image: string,
): Promise<AnalyzeState> {
  const guardian = await getCurrentGuardian();
  const child = /^[0-9a-f-]{36}$/i.test(childId)
    ? await getChild(childId)
    : null;
  if (!guardian || !child)
    return { status: "error", error: "자녀를 찾을 수 없습니다." };
  if (image.length > MAX_IMAGE_CHARS || !IMAGE_RE.test(image)) {
    return {
      status: "error",
      error: "사진을 읽지 못했습니다. JPG나 PNG 사진으로 다시 올려 주세요.",
    };
  }

  const remaining = await consumeParse(guardian.id);
  if (remaining === null) {
    return {
      status: "error",
      error:
        "오늘 분석 횟수(20회)를 모두 썼습니다. 내일 다시 하거나 직접 만들어 주세요.",
      remaining: 0,
    };
  }

  let extracted;
  try {
    extracted = await extractTermsFromImage(image);
  } catch (e) {
    // 사진·응답 내용은 남기지 않고 오류 종류만 남긴다 (D16)
    console.error("school calendar extract failed:", e instanceof Error ? e.name : "unknown");
    return {
      status: "error",
      error: "분석하지 못했습니다. 직접 만들어 주세요.",
      remaining,
    };
  }
  if (extracted.length === 0) {
    return {
      status: "error",
      error: "사진에서 학기·방학을 찾지 못했습니다. 직접 만들어 주세요.",
      remaining,
    };
  }

  const rows: ImportRow[] = extracted.slice(0, 12).map((t) => {
    const start = t.start_date && isValidDate(t.start_date) ? t.start_date : "";
    const end = t.end_date && isValidDate(t.end_date) ? t.end_date : "";
    return {
      kind: t.kind === "semester" ? "semester" : "vacation",
      name: t.name.trim().slice(0, 40),
      start,
      end,
      needsCheck:
        t.uncertain || !start || !end || rowProblem({ start, end }) !== null,
    };
  });
  return { status: "done", rows, remaining };
}

// S3와 같은 규칙: 종료일 ≥ 시작일, 최대 1년
function rowProblem(r: { start: string; end: string }) {
  if (!isValidDate(r.start) || !isValidDate(r.end))
    return "시작일과 종료일을 입력해 주세요.";
  if (r.end < r.start) return "종료일이 시작일보다 앞설 수 없습니다.";
  if (r.end >= oneYearAfter(r.start))
    return "기간은 최대 1년까지 만들 수 있습니다.";
  return null;
}

export type CreateResult = { ok: true } | { ok: false; error: string };

// 줄마다 따로 저장한다. 걸리는 줄은 이유를 돌려주고 나머지는 저장한다.
export async function createImportedTerms(
  childId: string,
  rows: ImportRow[],
): Promise<CreateResult[] | { error: string }> {
  const child = /^[0-9a-f-]{36}$/i.test(childId)
    ? await getChild(childId)
    : null;
  if (!child) return { error: "자녀를 찾을 수 없습니다." };
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 12) {
    return { error: "만들 기간이 없습니다." };
  }

  const supabase = await createClient();
  const results: CreateResult[] = [];
  for (const raw of rows) {
    const r = {
      kind: raw?.kind,
      name: String(raw?.name ?? "").trim(),
      start: String(raw?.start ?? ""),
      end: String(raw?.end ?? ""),
    };
    if (r.kind !== "vacation" && r.kind !== "semester") {
      results.push({ ok: false, error: "유형(방학/학기)을 골라 주세요." });
      continue;
    }
    if (!r.name) {
      results.push({ ok: false, error: "이름을 입력해 주세요." });
      continue;
    }
    const problem = rowProblem(r);
    if (problem) {
      results.push({ ok: false, error: problem });
      continue;
    }

    // 같은 자녀의 다른 기간(앞 줄에서 방금 만든 것 포함)과 겹치는지 (양끝 포함, D07)
    const { data: overlaps } = await supabase
      .from("terms")
      .select("name")
      .eq("child_id", child.id)
      .lte("start_date", r.end)
      .gte("end_date", r.start)
      .order("start_date")
      .limit(1);
    if (overlaps && overlaps.length > 0) {
      results.push({
        ok: false,
        error: `${withGwaWa(overlaps[0].name)} 날짜가 겹칩니다.`,
      });
      continue;
    }

    const { error } = await supabase.from("terms").insert({
      child_id: child.id,
      kind: r.kind,
      name: r.name,
      start_date: r.start,
      end_date: r.end,
    });
    if (error) {
      results.push({
        ok: false,
        error:
          error.code === "23P01"
            ? "다른 기간과 날짜가 겹칩니다."
            : "저장하지 못했습니다.",
      });
      continue;
    }
    results.push({ ok: true });
  }
  return results;
}
