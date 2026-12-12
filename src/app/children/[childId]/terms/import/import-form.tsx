"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  analyzeSchoolCalendar,
  createImportedTerms,
  type CreateResult,
  type ImportRow,
} from "@/app/actions/term-import";

const inputClass = "rounded border border-zinc-400 px-2 py-1 text-sm";
const buttonClass =
  "rounded border border-zinc-400 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800";

type Row = ImportRow & { key: number; result?: CreateResult };

// 서버 액션 한도(1MB) 안에 들도록 브라우저에서 사진을 줄여 JPEG로 바꾼다.
// 원본 사진은 서버로 보내지 않는다.
async function shrinkImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  let maxSide = 2000;
  let quality = 0.85;
  for (let i = 0; i < 6; i++) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length < 950_000) return url;
    maxSide = Math.round(maxSide * 0.8);
    quality = Math.max(0.6, quality - 0.05);
  }
  throw new Error("too large");
}

export function ImportForm({
  childId,
  initialRemaining,
}: {
  childId: string;
  initialRemaining: number;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [analyzing, startAnalyze] = useTransition();
  const [saving, startSave] = useTransition();
  const [saved, setSaved] = useState(false);

  const analyze = () => {
    if (!file) return;
    setError(null);
    setRows(null);
    setSaved(false);
    startAnalyze(async () => {
      let image: string;
      try {
        image = await shrinkImage(file);
      } catch {
        setError(
          "사진을 읽지 못했습니다. JPG나 PNG 사진으로 다시 올려 주세요.",
        );
        return;
      }
      const res = await analyzeSchoolCalendar(childId, image);
      if ("remaining" in res && res.remaining !== undefined) {
        setRemaining(res.remaining);
      }
      if (res.status === "done") {
        let key = 0;
        setRows(res.rows.map((r) => ({ ...r, key: key++ })));
      } else if (res.status === "error") {
        setError(res.error);
      }
    });
  };

  const update = (key: number, patch: Partial<ImportRow>) =>
    setRows((rs) =>
      rs!.map((r) =>
        // 고친 줄은 보호자가 확인한 것으로 본다
        r.key === key
          ? { ...r, ...patch, needsCheck: false, result: undefined }
          : r,
      ),
    );
  const remove = (key: number) =>
    setRows((rs) => rs!.filter((r) => r.key !== key));

  const pendingRows = rows?.filter((r) => !r.result?.ok) ?? [];
  const needsCheck = pendingRows.some(
    (r) => r.needsCheck || !r.start || !r.end || !r.name.trim(),
  );

  const createAll = () => {
    const targets = pendingRows;
    startSave(async () => {
      const res = await createImportedTerms(
        childId,
        targets.map(({ kind, name, start, end, needsCheck }) => ({
          kind,
          name,
          start,
          end,
          needsCheck,
        })),
      );
      if ("error" in res) {
        setError(res.error);
        return;
      }
      const byKey = new Map(targets.map((t, i) => [t.key, res[i]]));
      setRows((rs) =>
        rs!.map((r) =>
          byKey.has(r.key) ? { ...r, result: byKey.get(r.key) } : r,
        ),
      );
      setSaved(true);
    });
  };

  return (
    <div className="mt-4 flex flex-col gap-4">
      <p data-testid="privacy-note" className="text-sm text-zinc-700">
        Google Gemini로 보내 분석한 뒤 사진은 저장하지 않습니다.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          accept="image/*"
          aria-label="학사일정 사진"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm file:mr-2 file:cursor-pointer file:rounded file:border file:border-zinc-400 file:bg-zinc-50 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-zinc-100"
        />
        <button
          type="button"
          onClick={analyze}
          disabled={!file || analyzing || remaining === 0}
          className={buttonClass}
        >
          {analyzing ? "분석 중…" : "분석"}
        </button>
        <span data-testid="remaining" className="text-sm text-zinc-600">
          오늘 남은 분석 {remaining}회
        </span>
      </div>

      {analyzing && (
        <p className="text-sm text-zinc-600">
          사진을 읽고 있어요. 1분쯤 걸릴 수 있어요.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}{" "}
          <Link href={`/children/${childId}/terms/new`} className="underline">
            직접 만들기
          </Link>
        </p>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-300">
                  <th className="py-1">유형</th>
                  <th className="py-1">이름</th>
                  <th className="py-1">시작일</th>
                  <th className="py-1">종료일</th>
                  <th className="py-1" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const done = r.result?.ok === true;
                  const check = !done && (r.needsCheck || !r.start || !r.end);
                  return (
                    <tr
                      key={r.key}
                      data-testid="import-row"
                      className="border-b border-zinc-200 align-top"
                    >
                      <td className="py-1 pr-1">
                        <select
                          aria-label="유형"
                          value={r.kind}
                          disabled={done}
                          onChange={(e) =>
                            update(r.key, {
                              kind: e.target.value as ImportRow["kind"],
                            })
                          }
                          className={inputClass}
                        >
                          <option value="semester">학기</option>
                          <option value="vacation">방학</option>
                        </select>
                      </td>
                      <td className="py-1 pr-1">
                        <input
                          aria-label="이름"
                          value={r.name}
                          disabled={done}
                          onChange={(e) =>
                            update(r.key, { name: e.target.value })
                          }
                          className={`${inputClass} w-28`}
                        />
                      </td>
                      <td className="py-1 pr-1">
                        <input
                          type="date"
                          aria-label="시작일"
                          value={r.start}
                          disabled={done}
                          onChange={(e) =>
                            update(r.key, { start: e.target.value })
                          }
                          className={inputClass}
                        />
                      </td>
                      <td className="py-1 pr-1">
                        <input
                          type="date"
                          aria-label="종료일"
                          value={r.end}
                          disabled={done}
                          onChange={(e) =>
                            update(r.key, { end: e.target.value })
                          }
                          className={inputClass}
                        />
                      </td>
                      <td className="py-1 text-xs">
                        {done ? (
                          <span className="text-green-700">만들었어요</span>
                        ) : (
                          <div className="flex flex-col items-start gap-1">
                            {check && (
                              <span
                                data-testid="needs-check"
                                className="text-amber-700"
                              >
                                확인 필요
                              </span>
                            )}
                            {check && r.start && r.end && (
                              // 날짜를 고치지 않고 그대로 맞다고 확인할 때
                              <button
                                type="button"
                                onClick={() => update(r.key, {})}
                                className="text-amber-700 underline"
                              >
                                맞아요
                              </button>
                            )}
                            {r.result && !r.result.ok && (
                              <span
                                data-testid="row-error"
                                className="text-red-700"
                              >
                                {r.result.error}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => remove(r.key)}
                              className="text-zinc-600 underline"
                            >
                              빼기
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {needsCheck && (
            <p className="text-sm text-amber-700">
              &quot;확인 필요&quot; 줄의 날짜를 고치거나 빼면 만들 수 있어요.
            </p>
          )}

          {pendingRows.length > 0 ? (
            <button
              type="button"
              onClick={createAll}
              disabled={saving || needsCheck}
              className={`${buttonClass} self-start`}
            >
              {saving ? "만드는 중…" : `모두 만들기 (${pendingRows.length}개)`}
            </button>
          ) : (
            saved && (
              <p className="text-sm text-green-700">
                모두 만들었어요.{" "}
                <Link href={`/children/${childId}/terms`} className="underline">
                  기간 목록 보기
                </Link>
              </p>
            )
          )}
        </>
      )}
    </div>
  );
}
