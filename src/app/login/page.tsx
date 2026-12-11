import { Suspense } from "react";
import { signInWithGoogle } from "@/app/actions/auth";

const ERROR_MESSAGES: Record<string, string> = {
  start: "로그인을 시작하지 못했습니다. 다시 시도해 주세요.",
  callback: "로그인에 실패했습니다. 다시 시도해 주세요.",
  save: "계정 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-xl font-bold">학원 시간표 한판뜨기</h1>
      <Suspense fallback={null}>
        <LoginError searchParams={searchParams} />
      </Suspense>
      <form action={signInWithGoogle}>
        <button
          type="submit"
          className="w-full rounded border border-zinc-400 px-4 py-2 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          Google로 로그인
        </button>
      </form>
    </main>
  );
}

async function LoginError({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { error } = await searchParams;
  const key = typeof error === "string" ? error : undefined;
  if (!key) return null;
  return (
    <p role="alert" className="rounded bg-red-100 p-2 text-sm text-red-800">
      {ERROR_MESSAGES[key] ?? ERROR_MESSAGES.callback}
    </p>
  );
}
