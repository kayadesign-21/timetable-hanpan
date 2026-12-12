import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getChild } from "@/lib/children";
import { TERM_KIND_LABEL, formatDate, listTerms } from "@/lib/terms";

// S3. 자녀의 기간 목록. 내 자녀가 아니면 "찾을 수 없음".
export default function TermsPage({
  params,
}: PageProps<"/children/[childId]/terms">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <TermList params={params} />
      </Suspense>
    </main>
  );
}

async function TermList({
  params,
}: {
  params: PageProps<"/children/[childId]/terms">["params"];
}) {
  const { childId } = await params;
  const child = /^[0-9a-f-]{36}$/i.test(childId)
    ? await getChild(childId)
    : null;
  if (!child) notFound();

  const terms = await listTerms(child.id);

  return (
    <>
      <h1 className="text-xl font-bold">{child.nickname}의 기간</h1>
      {terms.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-600">아직 기간이 없어요.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {terms.map((term) => (
            <li key={term.id} data-testid="term-item">
              <span className="mr-2 rounded border border-zinc-400 px-1 text-xs">
                {TERM_KIND_LABEL[term.kind]}
              </span>
              <span className="font-medium">{term.name}</span>{" "}
              <span className="text-sm text-zinc-600">
                {formatDate(term.start_date)} ~ {formatDate(term.end_date)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 flex flex-wrap gap-2">
        <Link
          href={`/children/${child.id}/terms/new`}
          className="rounded border border-zinc-400 px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          기간 만들기
        </Link>
        <Link
          href={`/children/${child.id}/terms/import`}
          className="rounded border border-zinc-400 px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          학사일정 사진으로 만들기
        </Link>
      </p>
    </>
  );
}
