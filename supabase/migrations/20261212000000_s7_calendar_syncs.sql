-- S7. 등록한 수업이 Google 캘린더에 10분 전 알림과 함께 들어간다
-- 회차마다 Google에 반영한 버전과 상태를 기록한다 (R4)
-- 보호자는 자기 회차의 반영 상태만 읽고, 쓰기는 서버(service role)만 한다

create type public.sync_status as enum ('pending', 'syncing', 'synced', 'failed');

create table public.calendar_syncs (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  google_event_id text not null, -- 회차 ID에서 만든 고정값
  synced_version integer, -- 마지막으로 Google에 반영한 회차 버전
  status public.sync_status not null default 'pending',
  attempts integer not null default 0,
  last_error text,
  last_synced_at timestamptz,
  updated_at timestamptz not null default now()
);

create index calendar_syncs_guardian_status_idx
  on public.calendar_syncs (guardian_id, status);

alter table public.calendar_syncs enable row level security;

create policy "calendar_syncs: 본인 반영 상태 읽기"
  on public.calendar_syncs for select to authenticated
  using ((select auth.uid()) = guardian_id);

revoke insert, update, delete on table public.calendar_syncs from anon, authenticated;
