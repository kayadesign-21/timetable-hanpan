import Link from "next/link";
import { NewChildForm } from "./new-child-form";

// S2. 자녀 추가
export default function NewChildPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <h1 className="text-xl font-bold">자녀 추가</h1>
      <NewChildForm />
      <p className="mt-6 text-sm">
        <Link href="/children" className="underline">
          자녀 목록 보기
        </Link>
      </p>
    </main>
  );
}
