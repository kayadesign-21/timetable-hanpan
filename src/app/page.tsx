import { redirect } from "next/navigation";
import { Suspense } from "react";
import { homePath } from "@/lib/children";

// 로그인한 보호자의 첫 화면. 로그인 확인은 proxy.ts가 한다.
// 자녀가 없으면 /children/new, 있으면 /children (S5에서 /timetable로 바꾼다).
export default function Home() {
  return (
    <Suspense fallback={null}>
      <GoHome />
    </Suspense>
  );
}

async function GoHome() {
  redirect(await homePath());
  return null;
}
