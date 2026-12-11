import { NextResponse, type NextRequest } from "next/server";
import { homePath } from "@/lib/children";
import { createClient } from "@/lib/supabase/server";

// Google 로그인에서 돌아오는 주소(S1).
// 로그인을 마무리하고, 첫 로그인이면 guardians 행을 만든 뒤 다음 화면으로 보낸다.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const flowId = searchParams.get("sb_flow_id");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=callback`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(
    code,
    flowId ? { flowId } : undefined,
  );
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=callback`);
  }

  const user = data.user;
  const google = user.identities?.find((i) => i.provider === "google");
  const googleSub =
    (google?.identity_data?.sub as string | undefined) ?? google?.id ?? null;

  const { error: saveError } = await supabase
    .from("guardians")
    .upsert({ id: user.id, google_sub: googleSub }, { onConflict: "id" });

  if (saveError) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=save`);
  }

  // 자녀가 없으면 /children/new, 있으면 /children (S5에서 /timetable로 바꾼다).
  return NextResponse.redirect(`${origin}${await homePath(supabase)}`);
}
