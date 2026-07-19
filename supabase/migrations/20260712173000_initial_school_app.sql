create extension if not exists pgcrypto;

create table if not exists teacher_accounts (
  id text primary key,
  username text not null unique,
  password_hash text not null,
  display_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists classrooms (
  id text primary key,
  name text not null,
  initial_group_score integer not null default 100,
  initial_student_score integer not null default 25,
  created_at timestamptz not null default now()
);

create table if not exists groups (
  id text primary key,
  classroom_id text not null references classrooms(id) on delete cascade,
  name text not null,
  score integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists students (
  id text primary key,
  ra_final text not null unique,
  ra_base_normalized text not null,
  ra_digit text not null,
  uf text not null default 'SP',
  name text not null,
  birth_date timestamptz not null,
  classroom_id text not null references classrooms(id) on delete cascade,
  active_group_id text references groups(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  password_hash text not null,
  individual_score integer not null default 0,
  proficiency integer not null default 3,
  created_at timestamptz not null default now()
);

create table if not exists score_rules (
  id text primary key,
  classroom_id text references classrooms(id) on delete cascade,
  name text not null,
  description text not null,
  direction text not null check (direction in ('gain', 'loss')),
  target_type text not null check (target_type in ('student', 'group', 'both')),
  points integer not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists score_events (
  id text primary key,
  classroom_id text not null references classrooms(id) on delete cascade,
  rule_id text not null references score_rules(id) on delete restrict,
  rule_name text not null,
  direction text not null check (direction in ('gain', 'loss')),
  target_type text not null check (target_type in ('student', 'group', 'both')),
  points integer not null,
  created_at timestamptz not null default now(),
  created_by text not null,
  created_by_role text not null check (created_by_role in ('teacher', 'student')),
  student_id text references students(id) on delete set null,
  group_id text references groups(id) on delete set null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_at timestamptz,
  decided_by text
);

create table if not exists question_themes (
  id text primary key,
  classroom_id text not null references classrooms(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists questions (
  id text primary key,
  theme_id text not null references question_themes(id) on delete cascade,
  theme_name text not null,
  prompt text not null,
  options jsonb not null,
  correct_option_id text not null,
  explanation text not null default '',
  points integer not null default 0,
  award_group_points boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists question_attempts (
  id text primary key,
  student_id text not null references students(id) on delete cascade,
  question_id text not null references questions(id) on delete cascade,
  theme_name text not null,
  selected_option_id text not null,
  is_correct boolean not null,
  created_at timestamptz not null default now()
);

create table if not exists draw_weight_profiles (
  key text primary key,
  weight numeric not null,
  last_updated_at timestamptz not null,
  last_draw_at timestamptz
);

create table if not exists draw_events (
  id text primary key,
  classroom_id text not null references classrooms(id) on delete cascade,
  type text not null check (type in ('group', 'student_in_group', 'one_student_per_group')),
  participant_keys jsonb not null,
  selected_keys jsonb not null,
  weights_before jsonb not null,
  weights_after jsonb not null,
  created_at timestamptz not null default now(),
  created_by text not null
);

insert into classrooms (id, name, initial_group_score, initial_student_score)
values ('class-1', '1ª Série A', 100, 25)
on conflict (id) do nothing;

insert into teacher_accounts (id, username, password_hash, display_name, active)
values (
  'teacher-1',
  '7763',
  '$2b$10$5sarItSUz9Xz/0TRYu5F8.PWewS.TX0de.EqleJRb4aiZs6cTTE7C',
  'Professor Ander',
  true
)
on conflict (id) do nothing;
