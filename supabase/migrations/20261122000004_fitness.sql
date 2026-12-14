-- Fitness extension: walkpad fields, transformation plan, workout sessions, weekly check-ins.
alter table public.activity_logs
  add column speed_kmh numeric(4,1) check (speed_kmh is null or (speed_kmh >= 0 and speed_kmh <= 25)),
  add column distance_km numeric(6,2) check (distance_km is null or distance_km >= 0),
  add column incline_pct numeric(4,1) check (incline_pct is null or (incline_pct >= 0 and incline_pct <= 30)),
  add column calories_estimated boolean not null default false,
  add column source text check (source is null or source in ('walkpad','manual','device'));

-- One row per user: phase, dates, configuration and the user's workout customisations.
create table public.user_plans (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phase text not null default 'fat_loss' check (phase in ('fat_loss','maintenance','muscle')),
  programme_start date not null,
  phase_start date not null,
  duration_days int not null default 90 check (duration_days between 14 and 365),
  surplus_kcal int not null default 200 check (surplus_kcal between 50 and 500),
  protein_per_kg numeric(3,1) not null default 1.8 check (protein_per_kg between 0.8 and 3.0),
  maintenance_weeks int not null default 5 check (maintenance_weeks between 2 and 12),
  auto_suggest boolean not null default true,
  maintenance_from_kcal int,
  start_kg numeric(5,2) not null default 0,
  history jsonb not null default '[]'::jsonb,
  fitness jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_on date not null,
  title text not null,
  dow int not null check (dow between 1 and 7),
  kind text not null check (kind in ('strength','walk','recovery','rest')),
  started_at timestamptz not null,
  duration_sec int not null check (duration_sec >= 0),
  status text not null check (status in ('completed','stopped')),
  stop_reason text,
  kcal_estimate int not null default 0,        -- an estimate, never exact
  steps jsonb not null default '[]'::jsonb,    -- exercises, sets, reps, dumbbell weights, form ratings
  prs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index workout_sessions_user_date_idx on public.workout_sessions(user_id, logged_on);

create table public.weekly_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  checked_on date not null,
  week_avg_kg numeric(5,2),
  waist_cm numeric(5,1),
  energy int not null check (energy between 1 and 5),
  hunger int not null check (hunger between 1 and 5),
  sleep int not null check (sleep between 1 and 5),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index weekly_checkins_user_date_idx on public.weekly_checkins(user_id, checked_on);

create trigger user_plans_updated before update on public.user_plans for each row execute function public.set_updated_at();

alter table public.user_plans enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.weekly_checkins enable row level security;
create policy user_plans_own on public.user_plans for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy workout_sessions_own on public.workout_sessions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy weekly_checkins_own on public.weekly_checkins for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
