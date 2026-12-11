"use client";

import { useActionState } from "react";
import { createChild, type NewChildState } from "@/app/actions/children";

const initialState: NewChildState = {};

export function NewChildForm() {
  const [state, formAction, pending] = useActionState(
    createChild,
    initialState,
  );

  return (
    <form action={formAction} className="mt-4 flex flex-col gap-2">
      <label htmlFor="nickname" className="text-sm font-medium">
        별명
      </label>
      <input
        id="nickname"
        name="nickname"
        defaultValue={state.nickname}
        placeholder="예: 첫째"
        className="rounded border border-zinc-400 px-3 py-2"
      />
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
        {pending ? "추가 중…" : "추가"}
      </button>
    </form>
  );
}
