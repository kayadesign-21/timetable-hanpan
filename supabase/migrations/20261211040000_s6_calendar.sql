-- S6. Google 캘린더를 연결한다
-- 연결 상태는 보호자가 읽고, 갱신 토큰은 서버(service role)만 다룬다 (D04, R7)

create type public.calendar_status as enum (
  'not_connected', 'connected', 'needs_reconnect', 'disconnected'
);

create table public.calendar_connections (
  guardian_id uuid primary key references public.guardians (id) on delete cascade,
  calendar_id text,
  status public.calendar_status not null default 'not_connected',
  connected_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 서버 전용: 브라우저(anon·authenticated)는 읽기·쓰기 모두 불가
create table public.calendar_tokens (
  guardian_id uuid primary key references public.guardians (id) on delete cascade,
  refresh_token text not null,
  scope text not null,
  updated_at timestamptz not null default now()
);

alter table public.calendar_connections enable row level security;
alter table public.calendar_tokens enable row level security;

-- 보호자는 자기 연결 상태만 읽는다. 쓰기는 서버만 한다.
create policy "calendar_connections: 본인 상태 읽기"
  on public.calendar_connections for select to authenticated
  using ((select auth.uid()) = guardian_id);

-- calendar_tokens에는 정책을 만들지 않는다 (RLS가 모두 막고, service role만 접근).
-- 혹시 모를 권한 부여도 거둬 둔다.
revoke all on table public.calendar_tokens from anon, authenticated;
revoke insert, update, delete on table public.calendar_connections from anon, authenticated;
