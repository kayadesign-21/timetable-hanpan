import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getChild } from "@/lib/children";
import { formatDate, getTerm } from "@/lib/terms";
import { NewClassForm } from "./new-class-form";

// S4. 수업 직접 입력. 내 자녀의 기간이 아니면 "찾을 수 없음".
export default function NewClassPage({
  searchParams,
}: PageProps<"/classes/new">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <NewClass searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function NewClass({
  searchParams,
}: {
  searchParams: PageProps<"/classes/new">["searchParams"];
}) {
  const { term: termId } = await searchParams;
  const term =
    typeof termId === "string" && /^[0-9a-f-]{36}$/i.test(termId)
      ? await getTerm(termId)
      : null;
  if (!term) notFound();
  const child = await getChild(term.child_id);
  if (!child) notFound();

  return (
    <>
      <h1 className="text-xl font-bold">수업 추가</h1>
      <p className="text-sm text-zinc-600">
        {child.nickname} · {term.name} ({formatDate(term.start_date)} ~{" "}
        {formatDate(term.end_date)})
      </p>
      <NewClassForm
        termId={term.id}
        termStart={term.start_date}
        termEnd={term.end_date}
      />
      <p className="mt-6 text-sm">
        <Link
          href={`/timetable?child=${child.id}&term=${term.id}`}
          className="underline"
        >
          시간표로 돌아가기
        </Link>
      </p>
    </>
  );
}
