-- 시간표 한판뜨기 MVP 기본 스키마 (docs/04_prd.md 「데이터 구조」 기준)
-- 시간대는 Asia/Seoul. 날짜 범위는 양끝을 포함합니다.

-- 보호자: Supabase 로그인 사용자(auth.users)와 1:1
create table public.guardians (
  id uuid primary key references auth.users (id) on delete cascade,
  google_sub text unique,
  created_at timestamptz not null default now()
);

-- 자녀
create table public.children (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  nickname text not null,
  color text not null,
  created_at timestamptz not null default now()
);

-- 기간 (방학/학기)
create type public.term_kind as enum ('vacation', 'semester');

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  kind public.term_kind not null,
  name text not null,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- 수업
create type public.class_kind as enum ('regular', 'special', 'after_school');

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms (id) on delete cascade,
  name text not null,
  kind public.class_kind not null,
  institution text,
  location text,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- 일정 규칙: 반복(요일) 또는 일회성(단일 날짜)
create table public.schedule_rules (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  weekday smallint check (weekday between 1 and 7), -- 1=월 … 7=일
  single_date date,
  start_time time not null,
  end_time time not null,
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  check ((weekday is null) <> (single_date is null))
);

-- 회차: 실제로 열리는 한 번의 수업
create type public.session_status as enum ('scheduled', 'cancelled', 'deleted');

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  original_date date,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.session_status not null default 'scheduled',
  makeup_of_session_id uuid references public.sessions (id) on delete set null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index sessions_class_starts_idx on public.sessions (class_id, starts_at);

-- 캘린더 연결 (토큰은 여기 두지 않고 서버 전용 저장소에서 관리합니다)
create type public.calendar_permission as enum ('not_connected', 'connected', 'needs_reconnect', 'disconnected');

create table public.calendar_connections (
  guardian_id uuid primary key references public.guardians (id) on delete cascade,
  calendar_id text,
  permission_status public.calendar_permission not null default 'not_connected',
  updated_at timestamptz not null default now()
);

-- 회차별 Google 반영 기록
create type public.sync_status as enum ('pending', 'syncing', 'synced', 'failed');

create table public.calendar_syncs (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  google_event_id text not null,
  synced_version integer,
  status public.sync_status not null default 'pending',
  last_synced_at timestamptz,
  last_error text
);

-- 자녀 공유 링크 (토큰 원문은 저장하지 않고 해시만 저장)
create table public.child_shares (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  token_hash text not null unique,
  show_institution boolean not null default false,
  show_location boolean not null default false,
  reminders_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index child_shares_one_active_idx
  on public.child_shares (child_id) where revoked_at is null;

-- 자녀 기기 웹 푸시 구독
create table public.reminder_subscriptions (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.child_shares (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 리마인드 발송 기록
create type public.delivery_status as enum ('scheduled', 'sent', 'skipped', 'failed');

create table public.reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.reminder_subscriptions (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  session_version integer not null,
  send_at timestamptz not null,
  status public.delivery_status not null default 'scheduled',
  sent_at timestamptz,
  unique (subscription_id, session_id, session_version)
);

-- ─── 보안: 보호자는 자기 데이터만 보고 고칠 수 있습니다 ───
alter table public.guardians enable row level security;
alter table public.children enable row level security;
alter table public.terms enable row level security;
alter table public.classes enable row level security;
alter table public.schedule_rules enable row level security;
alter table public.sessions enable row level security;
alter table public.calendar_connections enable row level security;
alter table public.calendar_syncs enable row level security;
alter table public.child_shares enable row level security;
-- 구독·발송 기록은 서버(서비스 키)만 다룹니다. 정책이 없으므로 일반 사용자는 접근할 수 없습니다.
alter table public.reminder_subscriptions enable row level security;
alter table public.reminder_deliveries enable row level security;

create function public.owns_child(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.children c
    where c.id = target and c.guardian_id = (select auth.uid())
  );
$$;

create function public.owns_class(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.classes k
    join public.terms t on t.id = k.term_id
    join public.children c on c.id = t.child_id
    where k.id = target and c.guardian_id = (select auth.uid())
  );
$$;

create policy "own guardian row" on public.guardians
  for all using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own children" on public.children
  for all using (guardian_id = (select auth.uid())) with check (guardian_id = (select auth.uid()));

create policy "own terms" on public.terms
  for all using (public.owns_child(child_id)) with check (public.owns_child(child_id));

create policy "own classes" on public.classes
  for all using (
    exists (select 1 from public.terms t where t.id = term_id and public.owns_child(t.child_id))
  ) with check (
    exists (select 1 from public.terms t where t.id = term_id and public.owns_child(t.child_id))
  );

create policy "own schedule rules" on public.schedule_rules
  for all using (public.owns_class(class_id)) with check (public.owns_class(class_id));

create policy "own sessions" on public.sessions
  for all using (public.owns_class(class_id)) with check (public.owns_class(class_id));

create policy "own calendar connection" on public.calendar_connections
  for select using (guardian_id = (select auth.uid()));

create policy "own calendar syncs" on public.calendar_syncs
  for select using (guardian_id = (select auth.uid()));

create policy "own child shares" on public.child_shares
  for all using (public.owns_child(child_id)) with check (public.owns_child(child_id));

-- 로그인하면 보호자 행을 자동으로 만듭니다.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.guardians (id, google_sub)
  values (new.id, new.raw_user_meta_data ->> 'provider_id')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
