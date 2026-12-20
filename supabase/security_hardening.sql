-- Security Hardening Migration for Vidya Mandir Shinoli Budruk
-- Run this in Supabase -> SQL Editor BEFORE entering real student data.
-- Safe to re-run (idempotent).

-- 1. Teachers Allowlist Table (fixes: any signed-up user reading all student data)
-- Also disable public sign-ups in Supabase Dashboard -> Authentication -> Providers -> Email.
create table if not exists public.teachers (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'teacher' check (role in ('teacher', 'headmaster')),
  assigned_class_ids int[], -- null = all classes; array = restricted to those class IDs
  created_at timestamptz not null default now()
);

alter table public.teachers enable row level security;

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teachers
    where id = auth.uid()
      and lower(email) = 'gavadepralhad38@gmail.com'
  );
$$;

revoke all on function public.is_teacher() from public;
grant execute on function public.is_teacher() to authenticated;

create or replace function public.is_headmaster()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.teachers where id = auth.uid() and role = 'headmaster'
  );
$$;

revoke all on function public.is_headmaster() from public;
grant execute on function public.is_headmaster() to authenticated;

create or replace function public.can_access_class(p_class_id int)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teachers t
    where t.id = auth.uid()
      and (
        t.role = 'headmaster'
        or t.assigned_class_ids is null
        or p_class_id = any(t.assigned_class_ids)
      )
  );
$$;

revoke all on function public.can_access_class(int) from public;
grant execute on function public.can_access_class(int) to authenticated;

drop policy if exists "Teachers read own profile" on public.teachers;
create policy "Teachers read own profile"
  on public.teachers for select to authenticated
  using (id = auth.uid() or public.is_headmaster());

drop policy if exists "Headmaster manages teachers" on public.teachers;
create policy "Headmaster manages teachers"
  on public.teachers for all to authenticated
  using (public.is_headmaster())
  with check (public.is_headmaster());

-- 2. Rewrite Table RLS Policies (require verified teachers row + class access)
drop policy if exists "Teachers full access on classes" on public.classes;
create policy "Teachers full access on classes"
  on public.classes for all to authenticated
  using (public.can_access_class(id))
  with check (public.is_teacher());

drop policy if exists "Teachers full access on students" on public.students;
create policy "Teachers full access on students"
  on public.students for all to authenticated
  using (public.can_access_class(class_id))
  with check (public.can_access_class(class_id));

drop policy if exists "Teachers full access on attendance" on public.attendance;
create policy "Teachers full access on attendance"
  on public.attendance for all to authenticated
  using (
    exists (
      select 1 from public.students s
      where s.id = student_id and public.can_access_class(s.class_id)
    )
  )
  with check (
    exists (
      select 1 from public.students s
      where s.id = student_id and public.can_access_class(s.class_id)
    )
  );

drop policy if exists "Teachers full access on homework" on public.homework;
create policy "Teachers full access on homework"
  on public.homework for all to authenticated
  using (public.can_access_class(class_id))
  with check (public.can_access_class(class_id));

drop policy if exists "Teachers full access on homework_submissions" on public.homework_submissions;
create policy "Teachers full access on homework_submissions"
  on public.homework_submissions for all to authenticated
  using (
    exists (
      select 1 from public.homework h
      where h.id = homework_id and public.can_access_class(h.class_id)
    )
  )
  with check (
    exists (
      select 1 from public.homework h
      where h.id = homework_id and public.can_access_class(h.class_id)
    )
  );

drop policy if exists "Teachers full access on daily_quiz_unlocks" on public.daily_quiz_unlocks;
create policy "Teachers full access on daily_quiz_unlocks"
  on public.daily_quiz_unlocks for all to authenticated
  using (public.can_access_class(class_id))
  with check (public.can_access_class(class_id));

drop policy if exists "Teachers full access on daily_quiz_scores" on public.daily_quiz_scores;
create policy "Teachers full access on daily_quiz_scores"
  on public.daily_quiz_scores for all to authenticated
  using (public.can_access_class(class_id))
  with check (public.can_access_class(class_id));

-- 3. Attendance Audit Log (tracks manual/teacher attendance changes)
create table if not exists public.attendance_audit_log (
  id bigserial primary key,
  student_id int not null references public.students(id) on delete cascade,
  day date not null,
  old_status text,
  new_status text not null,
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);

alter table public.attendance_audit_log enable row level security;

drop policy if exists "Teachers read attendance audit log" on public.attendance_audit_log;
create policy "Teachers read attendance audit log"
  on public.attendance_audit_log for select to authenticated
  using (public.is_teacher());

create or replace function public.log_attendance_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.attendance_audit_log (student_id, day, old_status, new_status, changed_by)
    values (new.student_id, new.day, null, new.status, auth.uid());
  elsif (tg_op = 'UPDATE' and old.status is distinct from new.status) then
    insert into public.attendance_audit_log (student_id, day, old_status, new_status, changed_by)
    values (new.student_id, new.day, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_attendance_audit on public.attendance;
create trigger trg_attendance_audit
  after insert or update on public.attendance
  for each row execute function public.log_attendance_change();

-- 4. Server-Side Attendance Scan RPC (uses Asia/Kolkata server date & server now())
create or replace function public.record_attendance_scan(p_token text)
returns table(
  student_id int,
  student_name text,
  roll_no int,
  class_id int,
  day date,
  status text,
  scanned_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student public.students%rowtype;
  v_school_day date := (now() at time zone 'Asia/Kolkata')::date;
  v_att public.attendance%rowtype;
begin
  if not public.is_teacher() then
    raise exception 'Teacher account required';
  end if;

  select * into v_student from public.students where token = p_token;
  if v_student.id is null then
    raise exception 'Invalid student card token';
  end if;

  if not public.can_access_class(v_student.class_id) then
    raise exception 'You do not have access to this class';
  end if;

  insert into public.attendance (student_id, day, status, scanned_at)
  values (v_student.id, v_school_day, 'present', now())
  on conflict (student_id, day) do update
    set status = 'present',
        scanned_at = now()
  returning * into v_att;

  return query
  select v_student.id, v_student.name, v_student.roll_no, v_student.class_id,
         v_att.day, v_att.status, v_att.scanned_at;
end;
$$;

revoke all on function public.record_attendance_scan(text) from public;
grant execute on function public.record_attendance_scan(text) to authenticated;

-- 5. Regenerate Lost QR Token RPC (immediately invalidates old card)
create or replace function public.regenerate_student_token(p_student_id int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class_id int;
  v_new_token text;
begin
  if not public.is_teacher() then
    raise exception 'Teacher account required';
  end if;

  select class_id into v_class_id from public.students where id = p_student_id;
  if v_class_id is null then
    raise exception 'Student not found';
  end if;

  if not public.can_access_class(v_class_id) then
    raise exception 'You do not have access to this class';
  end if;

  v_new_token := replace(replace(encode(gen_random_bytes(12), 'base64'), '+', '-'), '/', '_');
  v_new_token := rtrim(v_new_token, '=');

  update public.students
  set token = v_new_token
  where id = p_student_id;

  return v_new_token;
end;
$$;

revoke all on function public.regenerate_student_token(int) from public;
grant execute on function public.regenerate_student_token(int) to authenticated;

-- 6. Limit Homework Retries (max 3 uploads) & Photo Payload Size (~3 MB)
alter table public.homework_submissions
  add column if not exists submission_count int not null default 1;

create or replace function public.submit_homework(
  p_token text,
  p_homework_id int,
  p_photo_data text,
  p_ai_status text default 'submitted',
  p_ai_score int default null,
  p_ai_feedback text default null
)
returns table(
  id int,
  homework_id int,
  ai_status text,
  ai_score int,
  ai_feedback text,
  submitted_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id int;
  v_class_id int;
  v_hw_class_id int;
  v_existing_count int;
  v_safe_status text;
  v_safe_score int;
  v_id int;
  v_hw_id int;
  v_ai_status text;
  v_ai_score int;
  v_ai_feedback text;
  v_submitted_at timestamptz;
begin
  if p_photo_data is null or octet_length(p_photo_data) > 4200000 then
    raise exception 'Homework photo must be under 3 MB';
  end if;

  select s.id, s.class_id into v_student_id, v_class_id
  from public.students s
  where s.token = p_token;

  if v_student_id is null then
    raise exception 'Invalid student card token';
  end if;

  select h.class_id into v_hw_class_id
  from public.homework h
  where h.id = p_homework_id;

  if v_hw_class_id is null or v_hw_class_id <> v_class_id then
    raise exception 'Homework does not belong to this student''s class';
  end if;

  select submission_count into v_existing_count
  from public.homework_submissions hs
  where hs.homework_id = p_homework_id and hs.student_id = v_student_id;

  if v_existing_count is not null and v_existing_count >= 3 then
    raise exception 'Maximum 3 uploads allowed per homework assignment';
  end if;

  v_safe_status := case
    when p_ai_status in ('submitted', 'checked', 'needs_review') then p_ai_status
    else 'submitted'
  end;

  v_safe_score := case
    when p_ai_score is null then null
    else greatest(0, least(100, p_ai_score))
  end;

  update public.homework_submissions hs
  set
    photo_data = p_photo_data,
    ai_status = v_safe_status,
    ai_score = v_safe_score,
    ai_feedback = p_ai_feedback,
    submission_count = hs.submission_count + 1,
    submitted_at = now()
  where hs.homework_id = p_homework_id
    and hs.student_id = v_student_id
  returning hs.id, hs.homework_id, hs.ai_status, hs.ai_score, hs.ai_feedback, hs.submitted_at
  into v_id, v_hw_id, v_ai_status, v_ai_score, v_ai_feedback, v_submitted_at;

  if not found then
    insert into public.homework_submissions (
      homework_id, student_id, photo_data, ai_status, ai_score, ai_feedback, submission_count, submitted_at
    )
    values (
      p_homework_id, v_student_id, p_photo_data, v_safe_status, v_safe_score, p_ai_feedback, 1, now()
    )
    returning
      public.homework_submissions.id,
      public.homework_submissions.homework_id,
      public.homework_submissions.ai_status,
      public.homework_submissions.ai_score,
      public.homework_submissions.ai_feedback,
      public.homework_submissions.submitted_at
    into v_id, v_hw_id, v_ai_status, v_ai_score, v_ai_feedback, v_submitted_at;
  end if;

  return query select v_id, v_hw_id, v_ai_status, v_ai_score, v_ai_feedback, v_submitted_at;
end;
$$;

revoke all on function public.submit_homework(text, int, text, text, int, text) from public;
grant execute on function public.submit_homework(text, int, text, text, int, text) to anon, authenticated;

-- 7. Enforce One Quiz Attempt Per Student Per Day + Score Cap (max 5)
create or replace function public.submit_daily_quiz_score(
  p_token text,
  p_day_date date,
  p_day_number int,
  p_score int,
  p_total int
)
returns table(
  day_date date,
  day_number int,
  score int,
  total_questions int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id int;
  v_class_id int;
  v_unlocked boolean;
  v_already_done boolean;
  v_safe_score int;
  v_safe_total int;
  v_day_date date;
  v_day_number int;
  v_score int;
  v_total int;
begin
  select s.id, s.class_id into v_student_id, v_class_id
  from public.students s
  where s.token = p_token;

  if v_student_id is null then
    raise exception 'Invalid student card token';
  end if;

  select exists(
    select 1 from public.daily_quiz_unlocks u
    where u.class_id = v_class_id and u.day_date = p_day_date
  ) into v_unlocked;

  if not v_unlocked then
    raise exception 'This day''s quiz is not unlocked by the teacher yet';
  end if;

  select exists(
    select 1 from public.daily_quiz_scores dqs
    where dqs.student_id = v_student_id and dqs.day_date = p_day_date
  ) into v_already_done;

  if v_already_done then
    raise exception 'Quiz already submitted for this day (one attempt allowed)';
  end if;

  v_safe_total := least(5, greatest(1, p_total));
  v_safe_score := greatest(0, least(v_safe_total, p_score));

  insert into public.daily_quiz_scores (
    class_id, student_id, day_date, day_number, score, total_questions, completed_at
  )
  values (
    v_class_id, v_student_id, p_day_date, p_day_number, v_safe_score, v_safe_total, now()
  )
  returning
    public.daily_quiz_scores.day_date,
    public.daily_quiz_scores.day_number,
    public.daily_quiz_scores.score,
    public.daily_quiz_scores.total_questions
  into v_day_date, v_day_number, v_score, v_total;

  return query select v_day_date, v_day_number, v_score, v_total;
end;
$$;

revoke all on function public.submit_daily_quiz_score(text, date, int, int, int) from public;
grant execute on function public.submit_daily_quiz_score(text, date, int, int, int) to anon, authenticated;

-- 8. Leaderboard First-Name Privacy (only first name shown to other parents)
create or replace function public.get_class_quiz_leaderboard(
  p_token text,
  p_today date default (now() at time zone 'Asia/Kolkata')::date
)
returns table(
  student_id int,
  student_name text,
  roll_no int,
  total_score bigint,
  total_questions bigint,
  days_completed bigint,
  today_score int,
  today_total int
)
language sql
security definer
set search_path = public
as $$
  with me as (
    select class_id from public.students where token = p_token limit 1
  )
  select
    s.id,
    split_part(s.name, ' ', 1) as student_name,
    s.roll_no,
    coalesce(sum(sc.score), 0)::bigint as total_score,
    coalesce(sum(sc.total_questions), 0)::bigint as total_questions,
    count(sc.id)::bigint as days_completed,
    max(case when sc.day_date = p_today then sc.score end) as today_score,
    max(case when sc.day_date = p_today then sc.total_questions end) as today_total
  from public.students s
  join me on me.class_id = s.class_id
  left join public.daily_quiz_scores sc on sc.student_id = s.id
  group by s.id, s.name, s.roll_no
  order by total_score desc, days_completed desc, s.roll_no asc;
$$;

revoke all on function public.get_class_quiz_leaderboard(text, date) from public;
grant execute on function public.get_class_quiz_leaderboard(text, date) to anon, authenticated;

-- 9. Lock Teacher Portal Exclusively to gavadepralhad38@gmail.com
create or replace function public.is_teacher_slot_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.teachers where lower(email) = 'gavadepralhad38@gmail.com'
  );
$$;

revoke all on function public.is_teacher_slot_open() from public;
grant execute on function public.is_teacher_slot_open() to anon, authenticated;

create or replace function public.claim_first_teacher(
  p_full_name text default 'Pralhad Gavade'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
begin
  if v_uid is null then
    raise exception 'Sign in first before claiming the teacher account';
  end if;

  select email into v_email from auth.users where id = v_uid;
  if v_email is null or lower(v_email) <> 'gavadepralhad38@gmail.com' then
    raise exception 'Access denied: only gavadepralhad38@gmail.com is allowed';
  end if;

  insert into public.teachers (id, email, full_name, role, assigned_class_ids)
  values (v_uid, v_email, coalesce(nullif(trim(p_full_name), ''), 'Pralhad Gavade'), 'headmaster', null)
  on conflict (id) do update
    set full_name = excluded.full_name,
        role = 'headmaster',
        assigned_class_ids = null;

  return true;
end;
$$;

revoke all on function public.claim_first_teacher(text) from public;
grant execute on function public.claim_first_teacher(text) to authenticated;

-- Register gavadepralhad38@gmail.com if already in auth.users, and remove any other accounts
insert into public.teachers (id, email, full_name, role, assigned_class_ids)
select id, email, 'Pralhad Gavade', 'headmaster', null
from auth.users
where lower(email) = 'gavadepralhad38@gmail.com'
on conflict (id) do update
  set full_name = excluded.full_name,
      role = 'headmaster',
      assigned_class_ids = null;

delete from public.teachers where lower(email) <> 'gavadepralhad38@gmail.com';
delete from auth.users where lower(email) <> 'gavadepralhad38@gmail.com';
