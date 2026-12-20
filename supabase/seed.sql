-- Optional sample seed data for quick testing (1 class + sample homework)
-- Run Step A BEFORE importing cards/students_with_tokens.csv (because students.class_id references classes.id).

-- Step A: Create a sample class
insert into public.classes (id, name)
values (1, 'Class 5A')
on conflict (id) do update set name = excluded.name;

-- Keep serial sequence aligned if explicit IDs were inserted
select setval(pg_get_serial_sequence('public.classes', 'id'), coalesce((select max(id) from public.classes), 1));

-- Step B: Sample homework (can run anytime after Step A)

insert into public.homework (class_id, title, details, due_date)
values
  (1, 'Math: Fractions Practice', 'Solve Exercise 4.2 questions 1 to 10 in your notebook.', current_date + 1),
  (1, 'Marathi: Nibandh Lekhan', 'Write 10 lines on "Majhi Shala" (माझी शाळा).', current_date + 2);
