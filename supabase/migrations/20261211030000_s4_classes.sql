-- S4. 정규 수업을 직접 입력한다
-- 수업(classes) · 반복 규칙(schedule_rules) · 회차(sessions)
-- 수업을 저장하면 개강일~종강일의 모든 회차를 미리 만든다 (D11)
-- 시각은 10분 단위 (D10), 시간대는 Asia/Seoul (R1)

create type public.class_kind as enum ('regular', 'special', 'after_school');
create type public.session_status as enum ('scheduled', 'cancelled', 'deleted');

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  kind public.class_kind not null,
  institution text,
  location text,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  constraint classes_dates_order check (end_date >= start_date)
);

create index classes_term_idx on public.classes (term_id);

create table public.schedule_rules (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  weekday smallint check (weekday between 1 and 7), -- 1 = 월요일 … 7 = 일요일
  single_date date, -- 하루짜리 일정(S10)
  start_time time not null,
  end_time time not null,
  valid_from date not null,
  valid_to date not null,
  constraint schedule_rules_one_kind check ((weekday is null) <> (single_date is null)),
  constraint schedule_rules_time_order check (end_time > start_time),
  constraint schedule_rules_ten_minutes check (
    extract(minute from start_time)::int % 10 = 0
    and extract(second from start_time) = 0
    and extract(minute from end_time)::int % 10 = 0
    and extract(second from end_time) = 0
  ),
  constraint schedule_rules_valid_order check (valid_to >= valid_from)
);

create index schedule_rules_class_idx on public.schedule_rules (class_id);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  rule_id uuid references public.schedule_rules (id) on delete set null,
  original_date date not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.session_status not null default 'scheduled',
  is_modified boolean not null default false,
  makeup_of_session_id uuid references public.sessions (id) on delete set null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_time_order check (ends_at > starts_at)
);

create index sessions_class_starts_idx on public.sessions (class_id, starts_at);

-- 권한: 보호자는 자기 자녀의 기간에만 수업을 만들고, 자기 수업·회차만 본다 (D03)
-- 상위 데이터(기간 → 자녀 → 보호자)를 따라가 확인한다.
alter table public.classes enable row level security;
alter table public.schedule_rules enable row level security;
alter table public.sessions enable row level security;

create function public.owns_term(p_term_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.terms t
    join public.children c on c.id = t.child_id
    where t.id = p_term_id
      and c.guardian_id = (select auth.uid())
  );
$$;

create function public.owns_class(p_class_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.classes k
    join public.terms t on t.id = k.term_id
    join public.children c on c.id = t.child_id
    where k.id = p_class_id
      and c.guardian_id = (select auth.uid())
  );
$$;

create policy "classes: 본인 수업 읽기"
  on public.classes for select to authenticated
  using (public.owns_term(term_id));
create policy "classes: 본인 기간에 수업 만들기"
  on public.classes for insert to authenticated
  with check (public.owns_term(term_id));

create policy "schedule_rules: 본인 규칙 읽기"
  on public.schedule_rules for select to authenticated
  using (public.owns_class(class_id));
create policy "schedule_rules: 본인 수업에 규칙 만들기"
  on public.schedule_rules for insert to authenticated
  with check (public.owns_class(class_id));

create policy "sessions: 본인 회차 읽기"
  on public.sessions for select to authenticated
  using (public.owns_class(class_id));
create policy "sessions: 본인 수업에 회차 만들기"
  on public.sessions for insert to authenticated
  with check (public.owns_class(class_id));

-- 수업·규칙·회차를 한 트랜잭션에서 함께 저장한다.
-- security invoker: 호출한 보호자의 RLS가 그대로 적용된다.
-- p_rules: [{"weekday": 1, "start_time": "17:00", "end_time": "18:30"}, …]
create function public.create_class_with_sessions(
  p_term_id uuid,
  p_name text,
  p_kind public.class_kind,
  p_institution text,
  p_location text,
  p_start_date date,
  p_end_date date,
  p_rules jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_term public.terms;
  v_class_id uuid;
  v_rule jsonb;
  v_rule_id uuid;
  v_weekday smallint;
  v_start time;
  v_end time;
  v_count integer := 0;
  v_added integer;
begin
  select * into v_term from public.terms where id = p_term_id;
  if not found then
    raise exception 'term not found' using errcode = 'P0002';
  end if;
  if p_start_date < v_term.start_date or p_end_date > v_term.end_date
     or p_end_date < p_start_date then
    raise exception 'class dates outside term' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rules) = 0 then
    raise exception 'no rules' using errcode = '22023';
  end if;

  insert into public.classes (term_id, name, kind, institution, location, start_date, end_date)
  values (p_term_id, btrim(p_name), p_kind, nullif(btrim(p_institution), ''),
          nullif(btrim(p_location), ''), p_start_date, p_end_date)
  returning id into v_class_id;

  for v_rule in select * from jsonb_array_elements(p_rules) loop
    v_weekday := (v_rule ->> 'weekday')::smallint;
    v_start := (v_rule ->> 'start_time')::time;
    v_end := (v_rule ->> 'end_time')::time;

    insert into public.schedule_rules (class_id, weekday, start_time, end_time, valid_from, valid_to)
    values (v_class_id, v_weekday, v_start, v_end, p_start_date, p_end_date)
    returning id into v_rule_id;

    insert into public.sessions (class_id, rule_id, original_date, starts_at, ends_at)
    select v_class_id, v_rule_id, d::date,
           (d::date + v_start) at time zone 'Asia/Seoul',
           (d::date + v_end) at time zone 'Asia/Seoul'
    from generate_series(p_start_date::timestamp, p_end_date::timestamp, interval '1 day') as d
    where extract(isodow from d) = v_weekday;

    get diagnostics v_added = row_count;
    v_count := v_count + v_added;
  end loop;

  return jsonb_build_object('class_id', v_class_id, 'session_count', v_count);
end;
$$;

revoke execute on function public.create_class_with_sessions from public, anon;
grant execute on function public.create_class_with_sessions to authenticated;
