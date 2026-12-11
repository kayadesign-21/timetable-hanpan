import Link from "next/link";
import { Suspense } from "react";
import { listChildren } from "@/lib/children";

// S2. 자녀 목록
export default function ChildrenPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <h1 className="text-xl font-bold">자녀</h1>
      <Suspense fallback={<p className="mt-4 text-sm">불러오는 중…</p>}>
        <ChildList />
      </Suspense>
      <p className="mt-6">
        <Link
          href="/children/new"
          className="rounded border border-zinc-400 px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          자녀 추가
        </Link>
      </p>
    </main>
  );
}

async function ChildList() {
  const children = await listChildren();

  if (children.length === 0) {
    return <p className="mt-4 text-sm text-zinc-600">아직 자녀가 없어요.</p>;
  }

  return (
    <ul className="mt-4 flex flex-col gap-2">
      {children.map((child) => (
        <li
          key={child.id}
          data-testid="child-item"
          className="flex items-center gap-2"
        >
          <span
            aria-label={`색 ${child.color}`}
            data-color={child.color}
            className="inline-block h-3 w-3 rounded-full"
            style={{ backgroundColor: child.color }}
          />
          <span>{child.nickname}</span>
        </li>
      ))}
    </ul>
  );
}
