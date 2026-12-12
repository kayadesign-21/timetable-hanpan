-- S21. 학사일정 사진 분석의 하루 횟수 제한 (D15: 보호자당 하루 20회)
-- S9(문자 붙여넣기)도 같은 표를 쓴다. 사진·분석 원문을 담는 칼럼은 없다 (D16).

create table public.parse_usage (
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  usage_date date not null, -- 서울 날짜
  count integer not null default 0 check (count >= 0),
  primary key (guardian_id, usage_date)
);

-- 권한: 보호자는 자기 사용 횟수만 읽는다. 늘리는 것은 서버(service role)만 한다.
alter table public.parse_usage enable row level security;

create policy "parse_usage: 본인 횟수 읽기"
  on public.parse_usage for select
  to authenticated
  using ((select auth.uid()) = guardian_id);

revoke insert, update, delete on public.parse_usage from anon, authenticated;

-- 횟수 1회 사용. 한도 안이면 사용 후 횟수를, 이미 다 썼으면 -1을 돌려준다.
-- 한 문장으로 처리해서 동시에 눌러도 한도를 넘지 않는다.
create function public.use_parse_quota(p_guardian_id uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_count integer;
begin
  insert into public.parse_usage as u (guardian_id, usage_date, count)
  values (p_guardian_id, v_today, 1)
  on conflict (guardian_id, usage_date)
  do update set count = u.count + 1
  where u.count < p_limit
  returning u.count into v_count;
  return coalesce(v_count, -1);
end;
$$;

revoke execute on function public.use_parse_quota from public, anon, authenticated;
grant execute on function public.use_parse_quota to service_role;
