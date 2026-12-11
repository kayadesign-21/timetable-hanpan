// S1에서는 로그인 후 도착하는 자리만 만든다. 자녀 등록 기능은 S2에서 만든다.
export default function NewChildPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <h1 className="text-xl font-bold">자녀 추가</h1>
      <p className="mt-2 text-sm text-zinc-600">
        다음 단계(S2)에서 만들어요.
      </p>
    </main>
  );
}
