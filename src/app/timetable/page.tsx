import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getChild } from "@/lib/children";
import { formatDate, getTerm } from "@/lib/terms";

// S3에서는 기간을 만든 뒤 도착하는 자리만 만든다. 주간 시간표는 S5에서 만든다.
// 내 자녀의 기간이 아니면 "찾을 수 없음".
export default function TimetablePage({
  searchParams,
}: PageProps<"/timetable">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <TimetablePlaceholder searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const UUID_RE = /^[0-9a-f-]{36}$/i;

async function TimetablePlaceholder({
  searchParams,
}: {
  searchParams: PageProps<"/timetable">["searchParams"];
}) {
  const { child: childId, term: termId, created } = await searchParams;

  if (typeof childId !== "string" || typeof termId !== "string") {
    return (
      <p className="text-sm text-zinc-600">
        주간 시간표는 다음 단계(S5)에서 만들어요.{" "}
        <Link href="/children" className="underline">
          자녀 목록
        </Link>
      </p>
    );
  }

  const [child, term] =
    UUID_RE.test(childId) && UUID_RE.test(termId)
      ? await Promise.all([getChild(childId), getTerm(termId)])
      : [null, null];
  if (!child || !term || term.child_id !== child.id) notFound();

  return (
    <>
      <h1 className="text-xl font-bold">
        {child.nickname} · {term.name}
      </h1>
      <p className="text-sm text-zinc-600">
        {formatDate(term.start_date)} ~ {formatDate(term.end_date)}
      </p>
      {typeof created === "string" && /^\d+$/.test(created) && (
        <p role="status" className="mt-4 rounded bg-green-50 p-3 text-sm text-green-800">
          회차 {created}개 생성
        </p>
      )}
      <p className="mt-4 rounded border border-dashed border-zinc-400 p-6 text-center text-sm text-zinc-600">
        주간 시간표는 다음 단계(S5)에서 만들어요.
      </p>
      <p className="mt-4">
        <Link
          href={`/classes/new?term=${term.id}`}
          className="rounded border border-zinc-400 px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          수업 추가
        </Link>
      </p>
    </>
  );
}
