import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getChild } from "@/lib/children";
import { NewTermForm } from "./new-term-form";

// S3. 기간 만들기. 내 자녀가 아니면 "찾을 수 없음".
export default function NewTermPage({
  params,
}: PageProps<"/children/[childId]/terms/new">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <NewTerm params={params} />
      </Suspense>
    </main>
  );
}

async function NewTerm({
  params,
}: {
  params: PageProps<"/children/[childId]/terms/new">["params"];
}) {
  const { childId } = await params;
  const child = /^[0-9a-f-]{36}$/i.test(childId)
    ? await getChild(childId)
    : null;
  if (!child) notFound();

  return (
    <>
      <h1 className="text-xl font-bold">{child.nickname}의 기간 만들기</h1>
      <NewTermForm childId={child.id} />
      <p className="mt-6 text-sm">
        <Link href={`/children/${child.id}/terms`} className="underline">
          {child.nickname}의 기간 목록 보기
        </Link>
      </p>
    </>
  );
}
