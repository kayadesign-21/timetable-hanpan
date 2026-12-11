-- S2. 첫째를 등록한다
-- 자녀: 보호자 1명이 여러 자녀를 관리한다 (D02). 수 제한 없음, 색은 자동 지정 (D06)

create table public.children (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) > 0),
  color text not null,       -- 기본 팔레트 색(#RRGGBB). 등록 순서대로 서버가 정한다.
  sort_order integer not null, -- 등록 순서(0부터)
  created_at timestamptz not null default now()
);

create index children_guardian_idx on public.children (guardian_id, sort_order);

-- 권한: 보호자는 자기 자녀만 보고 추가한다 (D03)
alter table public.children enable row level security;

create policy "children: 본인 자녀 읽기"
  on public.children for select
  to authenticated
  using ((select auth.uid()) = guardian_id);

create policy "children: 본인 자녀 추가"
  on public.children for insert
  to authenticated
  with check ((select auth.uid()) = guardian_id);

-- S1에서 미뤄 둔 연결: 마지막으로 본 자녀 (S12에서 사용)
alter table public.guardians
  add constraint guardians_last_child_id_fkey
  foreign key (last_child_id) references public.children (id) on delete set null;
