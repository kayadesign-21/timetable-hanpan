import { redirect } from "next/navigation";

// 로그인한 보호자의 첫 화면. 로그인 확인은 proxy.ts가 한다.
// S1에서는 자녀 추가 화면으로 보내고, S2·S5에서 자녀 유무에 따라 나눈다.
export default function Home() {
  redirect("/children/new");
}
