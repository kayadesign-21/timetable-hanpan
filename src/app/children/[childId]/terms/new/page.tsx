import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getChild } from "@/lib/children";

// S2에서는 자녀 추가 후 도착하는 자리만 만든다. 기간 만들기 기능은 S3에서 만든다.
// 내 자녀가 아니면 "찾을 수 없음"을 보여준다(S2 권한).
export default function NewTermPage({
  params,
}: PageProps<"/children/[childId]/terms/new">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <Suspense fallback={<p className="text-sm">불러오는 중…</p>}>
        <NewTermPlaceholder params={params} />
      </Suspense>
    </main>
  );
}

async function NewTermPlaceholder({
  params,
}: {
  params: PageProps<"/children/[childId]/terms/new">["params"];
}) {
  const { childId } = await params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(childId);
  const child = isUuid ? await getChild(childId) : null;
  if (!child) notFound();

  return (
    <>
      <h1 className="text-xl font-bold">{child.nickname}의 기간 만들기</h1>
      <p className="mt-2 text-sm text-zinc-600">다음 단계(S3)에서 만들어요.</p>
    </>
  );
}
