-- S3. 첫째의 겨울방학을 만든다
-- 기간: 자녀별 방학·학기. 같은 자녀의 기간끼리는 날짜가 겹치지 않고, 최대 1년 (D07)
-- 날짜는 양끝을 포함한다 (R1)

-- 겹침 금지 제약(EXCLUDE)에서 uuid 비교를 쓰기 위한 확장
create extension if not exists btree_gist with schema extensions;

create type public.term_kind as enum ('vacation', 'semester');

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  kind public.term_kind not null,
  name text not null check (char_length(btrim(name)) > 0),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  constraint terms_dates_order check (end_date >= start_date),
  constraint terms_max_one_year check (end_date < (start_date + interval '1 year')::date),
  constraint terms_no_overlap exclude using gist (
    child_id with =,
    daterange(start_date, end_date, '[]') with &&
  )
);

create index terms_child_idx on public.terms (child_id, start_date);

-- 권한: 보호자는 자기 자녀의 기간만 보고 만든다 (D03)
alter table public.terms enable row level security;

create policy "terms: 본인 자녀의 기간 읽기"
  on public.terms for select
  to authenticated
  using (
    exists (
      select 1 from public.children c
      where c.id = terms.child_id
        and c.guardian_id = (select auth.uid())
    )
  );

create policy "terms: 본인 자녀의 기간 만들기"
  on public.terms for insert
  to authenticated
  with check (
    exists (
      select 1 from public.children c
      where c.id = terms.child_id
        and c.guardian_id = (select auth.uid())
    )
  );
