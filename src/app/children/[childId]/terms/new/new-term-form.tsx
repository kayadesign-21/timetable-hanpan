"use client";

import { useActionState } from "react";
import { createTerm, type NewTermState } from "@/app/actions/terms";

const initialState: NewTermState = {};

export function NewTermForm({ childId }: { childId: string }) {
  const [state, formAction, pending] = useActionState(
    createTerm,
    initialState,
  );
  const v = state.values;

  return (
    // 오류 후 입력값을 다시 채우려고 key로 폼을 새로 그린다
    <form
      key={JSON.stringify(v ?? {})}
      action={formAction}
      className="mt-4 flex flex-col gap-3"
    >
      <input type="hidden" name="childId" value={childId} />
      <fieldset className="flex gap-4">
        <legend className="mb-1 text-sm font-medium">유형</legend>
        <label className="flex items-center gap-1">
          <input
            type="radio"
            name="kind"
            value="vacation"
            defaultChecked={(v?.kind ?? "vacation") === "vacation"}
          />
          방학
        </label>
        <label className="flex items-center gap-1">
          <input
            type="radio"
            name="kind"
            value="semester"
            defaultChecked={v?.kind === "semester"}
          />
          학기
        </label>
      </fieldset>

      <label className="flex flex-col gap-1 text-sm font-medium">
        이름
        <input
          name="name"
          defaultValue={v?.name}
          placeholder="예: 겨울방학"
          className="rounded border border-zinc-400 px-3 py-2 font-normal"
        />
      </label>

      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          시작일
          <input
            type="date"
            name="start"
            defaultValue={v?.start}
            className="rounded border border-zinc-400 px-3 py-2 font-normal"
          />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          종료일
          <input
            type="date"
            name="end"
            defaultValue={v?.end}
            className="rounded border border-zinc-400 px-3 py-2 font-normal"
          />
        </label>
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded border border-zinc-400 px-4 py-2 font-medium hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
      >
        {pending ? "만드는 중…" : "만들기"}
      </button>
    </form>
  );
}
