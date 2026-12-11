import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

// 서버 컴포넌트·서버 액션·라우트 핸들러에서 쓰는 Supabase 클라이언트.
// 로그인 세션은 쿠키에 있고, 데이터 접근은 DB의 RLS가 보호한다.
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase는 토큰 만료를 현재 시각으로 확인한다.
  // Cache Components에서는 그 전에 io()로 "요청 때 실행"임을 알려야 한다.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 서버 컴포넌트 렌더링 중에는 쿠키를 쓸 수 없다.
            // 세션 갱신은 proxy.ts가 맡으므로 무시해도 된다.
          }
        },
      },
    },
  );
}

// 지금 로그인한 보호자. 로그인하지 않았으면 null.
export async function getCurrentGuardian() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: (claims.email as string | undefined) ?? "" };
}
