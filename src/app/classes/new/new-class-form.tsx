"use client";

import { useActionState, useState } from "react";
import {
  createClass,
  type ClassFormValues,
  type NewClassState,
} from "@/app/actions/classes";
import {
  CLASS_KINDS,
  HOURS,
  MINUTES,
  WEEKDAYS,
  previewSessions,
  type RuleInput,
} from "@/lib/class-options";

const inputClass = "rounded border border-zinc-400 px-3 py-2 font-normal";
const selectClass = "rounded border border-zinc-400 px-1 py-1";

type Row = RuleInput & { key: number };

let nextKey = 1;
const toRows = (rules: RuleInput[]): Row[] =>
  rules.map((r) => ({ ...r, key: nextKey++ }));

export function NewClassForm({
  termId,
  termStart,
  termEnd,
}: {
  termId: string;
  termStart: string;
  termEnd: string;
}) {
  const [state, formAction, pending] = useActionState<NewClassState, FormData>(
    createClass,
    {},
  );
  const initial: ClassFormValues = state.values ?? {
    repeat: "weekly",
    date: termStart,
    name: "",
    kind: "regular",
    institution: "",
    location: "",
    start: termStart,
    end: termEnd,
    rules: [{ weekday: 1, start: "17:00", end: "18:00" }],
  };

  return (
    // 오류 후 입력값을 다시 채우려고 key로 폼을 새로 그린다
    <ClassFields
      key={JSON.stringify(state)}
      initial={initial}
      error={state.error}
      pending={pending}
      formAction={formAction}
      termId={termId}
      termStart={termStart}
      termEnd={termEnd}
    />
  );
}

function ClassFields({
  initial,
  error,
  pending,
  formAction,
  termId,
  termStart,
  termEnd,
}: {
  initial: ClassFormValues;
  error?: string;
  pending: boolean;
  formAction: (formData: FormData) => void;
  termId: string;
  termStart: string;
  termEnd: string;
}) {
  const [repeat, setRepeat] = useState(initial.repeat);
  const [date, setDate] = useState(initial.date);
  const [onceTime, setOnceTime] = useState<{ start: string; end: string }>(
    () => ({
      start: initial.rules[0]?.start || "17:00",
      end: initial.rules[0]?.end || "18:00",
    }),
  );
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [rows, setRows] = useState<Row[]>(() => toRows(initial.rules));

  const updateRow = (key: number, patch: Partial<RuleInput>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () =>
    setRows((rs) => [
      ...rs,
      { weekday: 1, start: "17:00", end: "18:00", key: nextKey++ },
    ]);
  const removeRow = (key: number) =>
    setRows((rs) => rs.filter((r) => r.key !== key));

  const once = repeat === "once";
  const preview = once
    ? { count: date ? 1 : 0, first: date, last: date }
    : previewSessions(start, end, rows);

  return (
    // noValidate: 날짜 범위 오류도 브라우저 말풍선이 아니라 아래 오류 문구로 보여준다
    // (min/max는 달력에서 기간 밖 날짜를 흐리게 하는 용도로만 쓴다)
    <form action={formAction} noValidate className="mt-4 flex flex-col gap-4">
      <input type="hidden" name="termId" value={termId} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        수업명
        <input
          name="name"
          defaultValue={initial.name}
          placeholder="예: 수학 학원"
          className={inputClass}
        />
      </label>

      <fieldset className="flex gap-4">
        <legend className="mb-1 text-sm font-medium">유형</legend>
        {CLASS_KINDS.map((k) => (
          <label key={k.value} className="flex items-center gap-1">
            <input
              type="radio"
              name="kind"
              value={k.value}
              defaultChecked={initial.kind === k.value}
            />
            {k.label}
          </label>
        ))}
      </fieldset>

      <fieldset className="flex gap-4">
        <legend className="mb-1 text-sm font-medium">일정</legend>
        {(
          [
            ["weekly", "반복"],
            ["once", "하루 (1회성)"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex items-center gap-1">
            <input
              type="radio"
              name="repeat"
              value={value}
              checked={repeat === value}
              onChange={() => setRepeat(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          기관 (선택)
          <input
            name="institution"
            defaultValue={initial.institution}
            className={inputClass}
          />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          장소 (선택)
          <input
            name="location"
            defaultValue={initial.location}
            className={inputClass}
          />
        </label>
      </div>

      {once ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm font-medium">
            날짜
            <input
              type="date"
              name="date"
              value={date}
              min={termStart}
              max={termEnd}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
            />
          </label>
          <div
            data-testid="once-time"
            className="flex flex-wrap items-center gap-1 text-sm"
          >
            <span className="mr-1 font-medium">시간</span>
            <TimeSelect
              prefix="start"
              label="시작"
              value={onceTime.start}
              onChange={(v) => setOnceTime((t) => ({ ...t, start: v }))}
            />
            <span>~</span>
            <TimeSelect
              prefix="end"
              label="종료"
              value={onceTime.end}
              onChange={(v) => setOnceTime((t) => ({ ...t, end: v }))}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-3">
            <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
              개강일
              <input
                type="date"
                name="start"
                value={start}
                min={termStart}
                max={termEnd}
                onChange={(e) => setStart(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
              종강일
              <input
                type="date"
                name="end"
                value={end}
                min={termStart}
                max={termEnd}
                onChange={(e) => setEnd(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">요일과 시간</legend>
            {rows.map((row, i) => (
              <div
                key={row.key}
                data-testid="rule-row"
                className="flex flex-wrap items-center gap-1 text-sm"
              >
                <select
                  name="weekday"
                  aria-label={`${i + 1}번째 요일`}
                  value={row.weekday}
                  onChange={(e) =>
                    updateRow(row.key, { weekday: Number(e.target.value) })
                  }
                  className={selectClass}
                >
                  {WEEKDAYS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
                <TimeSelect
                  prefix="start"
                  label={`${i + 1}번째 시작`}
                  value={row.start}
                  onChange={(v) => updateRow(row.key, { start: v })}
                />
                <span>~</span>
                <TimeSelect
                  prefix="end"
                  label={`${i + 1}번째 종료`}
                  value={row.end}
                  onChange={(v) => updateRow(row.key, { end: v })}
                />
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    className="ml-1 text-zinc-600 underline"
                  >
                    빼기
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addRow}
              className="self-start rounded border border-zinc-400 px-3 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              + 요일 추가
            </button>
          </fieldset>
        </>
      )}

      <p data-testid="session-preview" className="text-sm text-zinc-700">
        {preview.count > 0 ? (
          once ? (
            <>회차 1개가 만들어집니다 ({preview.first})</>
          ) : (
            <>
              회차 {preview.count}개가 만들어집니다 (첫 회차 {preview.first},
              마지막 회차 {preview.last})
            </>
          )
        ) : (
          "만들어질 회차가 없습니다."
        )}
      </p>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded border border-zinc-400 px-4 py-2 font-medium hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
      >
        {pending ? "저장 중…" : "저장"}
      </button>
    </form>
  );
}

// 시·분을 따로 고른다. 분은 10분 단위만 있다 (D10).
function TimeSelect({
  prefix,
  label,
  value,
  onChange,
}: {
  prefix: "start" | "end";
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [h, m] = value ? value.split(":") : ["", ""];
  return (
    <>
      <select
        name={`${prefix}H`}
        aria-label={`${label} 시`}
        value={h}
        onChange={(e) => onChange(`${e.target.value}:${m || "00"}`)}
        className={selectClass}
      >
        {HOURS.map((hh) => (
          <option key={hh} value={hh}>
            {hh}
          </option>
        ))}
      </select>
      :
      <select
        name={`${prefix}M`}
        aria-label={`${label} 분`}
        value={m}
        onChange={(e) => onChange(`${h || "00"}:${e.target.value}`)}
        className={selectClass}
      >
        {MINUTES.map((mm) => (
          <option key={mm} value={mm}>
            {mm}
          </option>
        ))}
      </select>
    </>
  );
}
