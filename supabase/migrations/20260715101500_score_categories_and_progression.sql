alter table classrooms
  add column if not exists current_lesson_index integer not null default 0;

create table if not exists score_categories (
  id text primary key,
  classroom_id text references classrooms(id) on delete cascade,
  key text not null,
  name text not null,
  description text not null default '',
  target_type text not null check (target_type in ('student', 'group', 'both')),
  max_points integer not null,
  starting_points integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists score_categories_scope_key_idx
  on score_categories (coalesce(classroom_id, '__global__'), key);

create table if not exists score_balances (
  id text primary key,
  classroom_id text not null references classrooms(id) on delete cascade,
  category_key text not null,
  target_type text not null check (target_type in ('student', 'group')),
  student_id text references students(id) on delete cascade,
  group_id text references groups(id) on delete cascade,
  points integer not null default 0,
  max_points integer not null default 200,
  updated_at timestamptz not null default now(),
  check (
    (target_type = 'student' and student_id is not null and group_id is null)
    or
    (target_type = 'group' and group_id is not null and student_id is null)
  )
);

create unique index if not exists score_balances_target_idx
  on score_balances (classroom_id, category_key, target_type, coalesce(student_id, '__none__'), coalesce(group_id, '__none__'));

create table if not exists score_streaks (
  id text primary key,
  classroom_id text not null references classrooms(id) on delete cascade,
  rule_id text not null references score_rules(id) on delete cascade,
  target_type text not null check (target_type in ('student', 'group')),
  student_id text references students(id) on delete cascade,
  group_id text references groups(id) on delete cascade,
  count integer not null default 0,
  last_event_at timestamptz not null default now(),
  last_lesson_index integer not null default 0,
  check (
    (target_type = 'student' and student_id is not null and group_id is null)
    or
    (target_type = 'group' and group_id is not null and student_id is null)
  )
);

create unique index if not exists score_streaks_target_idx
  on score_streaks (classroom_id, rule_id, target_type, coalesce(student_id, '__none__'), coalesce(group_id, '__none__'));

alter table score_rules
  add column if not exists category_key text,
  add column if not exists strategy text check (strategy in ('fixed', 'group_size_scaled', 'group_size_scaled_streak')),
  add column if not exists group_size_points4 integer,
  add column if not exists group_size_points5 integer,
  add column if not exists recovery_window_lessons integer,
  add column if not exists max_streak_step integer;

alter table score_events
  add column if not exists category_key text,
  add column if not exists base_points integer not null default 0,
  add column if not exists multiplier integer not null default 1,
  add column if not exists streak_count integer not null default 1,
  add column if not exists lesson_index integer not null default 0;

update classrooms
set name = '1ª Série A'
where id = 'class-1';

insert into classrooms (id, name, initial_group_score, initial_student_score, current_lesson_index)
values
  ('class-2', '2ª Série A', 100, 25, 0),
  ('class-3', '3ª Série A', 100, 25, 0)
on conflict (id) do nothing;

insert into score_categories (
  id,
  classroom_id,
  key,
  name,
  description,
  target_type,
  max_points,
  starting_points,
  sort_order,
  is_active
)
values
  ('category-behavior', null, 'behavior', 'Comportamento', 'Conduta, foco e respeito durante a aula.', 'both', 200, 200, 1, true),
  ('category-notebook', null, 'notebook', 'Caderno', 'Anotações da explicação, dúvidas e organização.', 'both', 200, 200, 2, true),
  ('category-tests', null, 'tests', 'Provas', 'Pontuação de provas internas, externas e atividades avaliativas.', 'both', 200, 0, 3, true),
  ('category-challenge-individual', null, 'challenge_individual', 'Desafios individuais', 'Flash cards, desafios rápidos e missões individuais.', 'both', 200, 0, 4, true),
  ('category-challenge-group', null, 'challenge_group', 'Desafios em grupo', 'Disputas e atividades colaborativas por grupo.', 'both', 200, 0, 5, true)
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  target_type = excluded.target_type,
  max_points = excluded.max_points,
  starting_points = excluded.starting_points,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into score_rules (
  id,
  classroom_id,
  name,
  description,
  direction,
  target_type,
  points,
  category_key,
  strategy,
  group_size_points4,
  group_size_points5,
  recovery_window_lessons,
  max_streak_step,
  is_active
)
values
  ('rule-talk', null, 'Falar durante a explicação', 'Perda progressiva para o grupo quando fala durante a explicação.', 'loss', 'group', 4, 'behavior', 'group_size_scaled_streak', 5, 4, 3, 4, true),
  ('rule-notebook-missing', null, 'Caderno incompleto', 'Perda progressiva quando o grupo não registra a aula.', 'loss', 'group', 2, 'notebook', 'group_size_scaled_streak', 4, 2, 3, 4, true),
  ('rule-notebook-complete', null, 'Caderno completo', 'Recuperação de pontos do caderno até o teto da categoria.', 'gain', 'group', 2, 'notebook', 'group_size_scaled', 4, 2, null, null, true),
  ('rule-question', null, 'Acerto em questão', 'Ganho por acerto em questões e estudos em casa.', 'gain', 'student', 10, 'tests', 'fixed', null, null, null, null, true),
  ('rule-test-internal', null, 'Prova interna', 'Lançamento manual de pontuação para prova interna.', 'gain', 'student', 25, 'tests', 'fixed', null, null, null, null, true),
  ('rule-test-external', null, 'Prova externa', 'Lançamento manual de pontuação para prova externa.', 'gain', 'student', 40, 'tests', 'fixed', null, null, null, null, true),
  ('rule-challenge-student', null, 'Desafio individual concluído', 'Pontuação por desafio individual concluído.', 'gain', 'student', 20, 'challenge_individual', 'fixed', null, null, null, null, true),
  ('rule-challenge-group', null, 'Desafio em grupo concluído', 'Pontuação para o grupo em desafios colaborativos.', 'gain', 'group', 25, 'challenge_group', 'fixed', null, null, null, null, true)
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  direction = excluded.direction,
  target_type = excluded.target_type,
  points = excluded.points,
  category_key = excluded.category_key,
  strategy = excluded.strategy,
  group_size_points4 = excluded.group_size_points4,
  group_size_points5 = excluded.group_size_points5,
  recovery_window_lessons = excluded.recovery_window_lessons,
  max_streak_step = excluded.max_streak_step,
  is_active = excluded.is_active;

alter table teacher_accounts enable row level security;
alter table classrooms enable row level security;
alter table groups enable row level security;
alter table students enable row level security;
alter table score_rules enable row level security;
alter table score_events enable row level security;
alter table score_categories enable row level security;
alter table score_balances enable row level security;
alter table score_streaks enable row level security;
alter table question_themes enable row level security;
alter table questions enable row level security;
alter table question_attempts enable row level security;
alter table draw_weight_profiles enable row level security;
alter table draw_events enable row level security;
