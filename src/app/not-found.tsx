import Link from "next/link";

// 없는 주소이거나 내 데이터가 아닐 때 보여주는 화면
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <h1 className="text-xl font-bold">찾을 수 없음</h1>
      <p className="mt-2 text-sm text-zinc-600">
        주소가 잘못되었거나 볼 수 없는 정보예요.
      </p>
      <p className="mt-4 text-sm">
        <Link href="/" className="underline">
          처음으로
        </Link>
      </p>
    </main>
  );
}
