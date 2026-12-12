-- S10. 하루짜리 일정: 규칙에 single_date가 있으면 그 날짜에만 회차 1개를 만든다.
-- 반복 규칙(weekday)은 S4와 똑같이 동작한다. 함수 이름·인자·권한은 그대로다.
create or replace function public.create_class_with_sessions(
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
  v_single date;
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
    v_single := (v_rule ->> 'single_date')::date;
    v_start := (v_rule ->> 'start_time')::time;
    v_end := (v_rule ->> 'end_time')::time;

    if v_single is not null and (v_single < p_start_date or v_single > p_end_date) then
      raise exception 'single date outside class dates' using errcode = '22023';
    end if;

    -- weekday와 single_date 중 하나만 있어야 한다 (테이블 check가 막는다)
    insert into public.schedule_rules (class_id, weekday, single_date, start_time, end_time, valid_from, valid_to)
    values (v_class_id, v_weekday, v_single, v_start, v_end, p_start_date, p_end_date)
    returning id into v_rule_id;

    if v_single is not null then
      insert into public.sessions (class_id, rule_id, original_date, starts_at, ends_at)
      values (v_class_id, v_rule_id, v_single,
              (v_single + v_start) at time zone 'Asia/Seoul',
              (v_single + v_end) at time zone 'Asia/Seoul');
    else
      insert into public.sessions (class_id, rule_id, original_date, starts_at, ends_at)
      select v_class_id, v_rule_id, d::date,
             (d::date + v_start) at time zone 'Asia/Seoul',
             (d::date + v_end) at time zone 'Asia/Seoul'
      from generate_series(p_start_date::timestamp, p_end_date::timestamp, interval '1 day') as d
      where extract(isodow from d) = v_weekday;
    end if;

    get diagnostics v_added = row_count;
    v_count := v_count + v_added;
  end loop;

  return jsonb_build_object('class_id', v_class_id, 'session_count', v_count);
end;
$$;

revoke execute on function public.create_class_with_sessions from public, anon;
grant execute on function public.create_class_with_sessions to authenticated;
