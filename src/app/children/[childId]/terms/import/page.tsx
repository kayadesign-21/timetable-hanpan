import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getChild } from "@/lib/children";
import { remainingParses } from "@/lib/parse-quota";
import { ImportForm } from "./import-form";

// S21. 학사일정 사진으로 학기·방학을 한 번에 만든다. 내 자녀가 아니면 "찾을 수 없음".
export default function ImportTermsPage({
  params,
}: PageProps<"/children/[childId]/terms/import">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <ImportTerms params={params} />
      </Suspense>
    </main>
  );
}

async function ImportTerms({
  params,
}: {
  params: PageProps<"/children/[childId]/terms/import">["params"];
}) {
  const { childId } = await params;
  const child = /^[0-9a-f-]{36}$/i.test(childId)
    ? await getChild(childId)
    : null;
  if (!child) notFound();
  const remaining = await remainingParses();

  return (
    <>
      <h1 className="text-xl font-bold">
        {child.nickname}의 기간을 학사일정 사진으로 만들기
      </h1>
      <ImportForm childId={child.id} initialRemaining={remaining} />
      <p className="mt-6 flex gap-4 text-sm">
        <Link href={`/children/${child.id}/terms`} className="underline">
          {child.nickname}의 기간 목록 보기
        </Link>
        <Link href={`/children/${child.id}/terms/new`} className="underline">
          직접 만들기
        </Link>
      </p>
    </>
  );
}
