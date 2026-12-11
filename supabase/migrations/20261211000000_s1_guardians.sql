-- S1. 보호자가 Google로 로그인한다
-- 보호자: Supabase 로그인 사용자(auth.users)와 1:1 (D02)

create table public.guardians (
  id uuid primary key references auth.users (id) on delete cascade,
  google_sub text unique,
  last_child_id uuid, -- 마지막으로 본 자녀(S12에서 사용). children 표가 생기는 S2에서 외래 키를 건다.
  created_at timestamptz not null default now()
);

-- 권한: 보호자는 자기 행만 읽고 만들고 고친다 (D03)
alter table public.guardians enable row level security;

create policy "guardians: 본인 행 읽기"
  on public.guardians for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "guardians: 본인 행 만들기"
  on public.guardians for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "guardians: 본인 행 고치기"
  on public.guardians for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 삭제 정책은 만들지 않는다. 탈퇴는 auth 사용자 삭제(cascade)로만 한다.
