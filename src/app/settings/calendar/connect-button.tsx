"use client";

import { useFormStatus } from "react-dom";
import { startCalendarConnect } from "@/app/actions/calendar";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded border border-zinc-400 px-4 py-2 font-medium hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
    >
      {pending ? "연결 중…" : label}
    </button>
  );
}

export function ConnectButton({ label }: { label: string }) {
  return (
    <form action={startCalendarConnect}>
      <SubmitButton label={label} />
    </form>
  );
}
