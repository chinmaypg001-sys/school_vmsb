-- School QR Attendance, Homework, AI Verification, Daily Quiz & Student ID Schema
-- Run this in Supabase -> SQL Editor

-- 1. Tables
create table if not exists public.classes (
  id serial primary key,
  name text not null unique
);

create table if not exists public.students (
  id serial primary key,
  token text unique not null,
  name text not null,
  roll_no int not null,
  class_id int not null references public.classes(id) on delete cascade,
  photo_data text,
  parent_name text,
  phone text,
  dob text,
  blood_group text,
  address text,
  extra_info text,
  unique (class_id, roll_no)
);

-- Ensure new ID card columns exist if students table was created earlier
alter table public.students
  add column if not exists photo_data text,
  add column if not exists parent_name text,
  add column if not exists phone text,
  add column if not exists dob text,
  add column if not exists blood_group text,
  add column if not exists address text,
  add column if not exists extra_info text;

create table if not exists public.attendance (
  id serial primary key,
  student_id int not null references public.students(id) on delete cascade,
  day date not null,
  status text not null default 'present' check (status in ('present', 'absent')),
  scanned_at timestamptz not null default now(),
  unique (student_id, day)
);

create table if not exists public.homework (
  id serial primary key,
  class_id int not null references public.classes(id) on delete cascade,
  title text not null,
  details text,
  due_date date,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_class on public.students(class_id);
create index if not exists idx_attendance_day on public.attendance(day);
create index if not exists idx_homework_class_created on public.homework(class_id, created_at desc);

-- 2. Parent / Student Homework RPCs
create or replace function public.get_homework(p_token text)
returns table(
  student_name text,
  class_name text,
  title text,
  details text,
  due_date date,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select s.name, c.name, h.title, h.details, h.due_date, h.created_at
  from public.students s
  join public.classes c on c.id = s.class_id
  left join public.homework h on h.class_id = s.class_id
  where s.token = p_token
  order by h.created_at desc nulls last
  limit 20;
$$;

revoke all on function public.get_homework(text) from public;
grant execute on function public.get_homework(text) to anon, authenticated;

create or replace function public.get_homework_with_ids(p_token text)
returns table(
  homework_id int,
  student_name text,
  class_name text,
  title text,
  details text,
  due_date date,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select h.id, s.name, c.name, h.title, h.details, h.due_date, h.created_at
  from public.students s
  join public.classes c on c.id = s.class_id
  left join public.homework h on h.class_id = s.class_id
  where s.token = p_token
  order by h.created_at desc nulls last
  limit 20;
$$;

revoke all on function public.get_homework_with_ids(text) from public;
grant execute on function public.get_homework_with_ids(text) to anon, authenticated;

-- 3. Row Level Security (RLS)
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;
alter table public.homework enable row level security;

drop policy if exists "Teachers full access on classes" on public.classes;
create policy "Teachers full access on classes"
  on public.classes for all to authenticated using (true) with check (true);

drop policy if exists "Teachers full access on students" on public.students;
create policy "Teachers full access on students"
  on public.students for all to authenticated using (true) with check (true);

drop policy if exists "Teachers full access on attendance" on public.attendance;
create policy "Teachers full access on attendance"
  on public.attendance for all to authenticated using (true) with check (true);

drop policy if exists "Teachers full access on homework" on public.homework;
create policy "Teachers full access on homework"
  on public.homework for all to authenticated using (true) with check (true);

-- 4. Homework Submissions & AI Verification
create table if not exists public.homework_submissions (
  id serial primary key,
  homework_id int not null references public.homework(id) on delete cascade,
  student_id int not null references public.students(id) on delete cascade,
  photo_data text,
  ai_status text not null default 'submitted' check (ai_status in ('submitted', 'checked', 'needs_review')),
  ai_score int check (ai_score is null or (ai_score >= 0 and ai_score <= 100)),
  ai_feedback text,
  submitted_at timestamptz not null default now(),
  unique (homework_id, student_id)
);

create index if not exists idx_hw_submissions_hw on public.homework_submissions(homework_id);
create index if not exists idx_hw_submissions_student on public.homework_submissions(student_id);

alter table public.homework_submissions enable row level security;

drop policy if exists "Teachers full access on homework_submissions" on public.homework_submissions;
create policy "Teachers full access on homework_submissions"
  on public.homework_submissions for all to authenticated using (true) with check (true);

create or replace function public.get_student_submissions(p_token text)
returns table(
  homework_id int,
  ai_status text,
  ai_score int,
  ai_feedback text,
  photo_data text,
  submitted_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select hs.homework_id, hs.ai_status, hs.ai_score, hs.ai_feedback, hs.photo_data, hs.submitted_at
  from public.students s
  join public.homework_submissions hs on hs.student_id = s.id
  where s.token = p_token;
$$;

revoke all on function public.get_student_submissions(text) from public;
grant execute on function public.get_student_submissions(text) to anon, authenticated;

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
  v_safe_status text;
  v_safe_score int;
  v_id int;
  v_hw_id int;
  v_ai_status text;
  v_ai_score int;
  v_ai_feedback text;
  v_submitted_at timestamptz;
begin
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
    submitted_at = now()
  where hs.homework_id = p_homework_id
    and hs.student_id = v_student_id
  returning hs.id, hs.homework_id, hs.ai_status, hs.ai_score, hs.ai_feedback, hs.submitted_at
  into v_id, v_hw_id, v_ai_status, v_ai_score, v_ai_feedback, v_submitted_at;

  if not found then
    insert into public.homework_submissions (
      homework_id, student_id, photo_data, ai_status, ai_score, ai_feedback, submitted_at
    )
    values (
      p_homework_id, v_student_id, p_photo_data, v_safe_status, v_safe_score, p_ai_feedback, now()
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

-- 5. Daily Day-Wise Marathi Quiz & Class Leaderboard
create table if not exists public.daily_quiz_unlocks (
  id serial primary key,
  class_id int not null references public.classes(id) on delete cascade,
  day_date date not null,
  day_number int not null check (day_number >= 1),
  unlocked_at timestamptz not null default now(),
  unique (class_id, day_date)
);

create table if not exists public.daily_quiz_scores (
  id serial primary key,
  class_id int not null references public.classes(id) on delete cascade,
  student_id int not null references public.students(id) on delete cascade,
  day_date date not null,
  day_number int not null check (day_number >= 1),
  score int not null check (score >= 0),
  total_questions int not null check (total_questions > 0),
  completed_at timestamptz not null default now(),
  unique (student_id, day_date)
);

create index if not exists idx_quiz_unlocks_class on public.daily_quiz_unlocks(class_id, day_date desc);
create index if not exists idx_quiz_scores_class_day on public.daily_quiz_scores(class_id, day_date desc);
create index if not exists idx_quiz_scores_student on public.daily_quiz_scores(student_id);

alter table public.daily_quiz_unlocks enable row level security;
alter table public.daily_quiz_scores enable row level security;

drop policy if exists "Teachers full access on daily_quiz_unlocks" on public.daily_quiz_unlocks;
create policy "Teachers full access on daily_quiz_unlocks"
  on public.daily_quiz_unlocks for all to authenticated using (true) with check (true);

drop policy if exists "Teachers full access on daily_quiz_scores" on public.daily_quiz_scores;
create policy "Teachers full access on daily_quiz_scores"
  on public.daily_quiz_scores for all to authenticated using (true) with check (true);

create or replace function public.get_daily_quiz_status(p_token text)
returns table(
  student_id int,
  student_name text,
  class_id int,
  class_name text,
  day_date date,
  day_number int,
  my_score int,
  my_total int
)
language sql
security definer
set search_path = public
as $$
  select
    s.id,
    s.name,
    c.id,
    c.name,
    u.day_date,
    u.day_number,
    sc.score,
    sc.total_questions
  from public.students s
  join public.classes c on c.id = s.class_id
  left join public.daily_quiz_unlocks u on u.class_id = s.class_id
  left join public.daily_quiz_scores sc
    on sc.student_id = s.id and sc.day_date = u.day_date
  where s.token = p_token
  order by u.day_date desc nulls last
  limit 30;
$$;

revoke all on function public.get_daily_quiz_status(text) from public;
grant execute on function public.get_daily_quiz_status(text) to anon, authenticated;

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

  v_safe_total := greatest(1, p_total);
  v_safe_score := greatest(0, least(v_safe_total, p_score));

  update public.daily_quiz_scores dqs
  set
    score = greatest(dqs.score, v_safe_score),
    total_questions = v_safe_total,
    completed_at = now()
  where dqs.student_id = v_student_id
    and dqs.day_date = p_day_date
  returning dqs.day_date, dqs.day_number, dqs.score, dqs.total_questions
  into v_day_date, v_day_number, v_score, v_total;

  if not found then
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
  end if;

  return query select v_day_date, v_day_number, v_score, v_total;
end;
$$;

revoke all on function public.submit_daily_quiz_score(text, date, int, int, int) from public;
grant execute on function public.submit_daily_quiz_score(text, date, int, int, int) to anon, authenticated;

create or replace function public.get_class_quiz_leaderboard(
  p_token text,
  p_today date default current_date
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
    s.name,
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

-- 6. Enable Realtime on all live tables
do $$
begin
  alter publication supabase_realtime add table public.classes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.students;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.attendance;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.homework;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.homework_submissions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.daily_quiz_unlocks;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.daily_quiz_scores;
exception when duplicate_object then null;
end $$;
