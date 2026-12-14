-- NutriTrack core schema. Run with `supabase db push`.
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────────────────── profiles & goals
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  age int check (age between 10 and 110),
  gender text check (gender in ('male','female','other')),
  height_cm numeric(5,1) check (height_cm between 80 and 250),
  diet text not null default 'veg' check (diet in ('veg','non_veg','egg')),
  allergies text[] not null default '{}',
  dislikes text[] not null default '{}',
  meals_per_day int not null default 4 check (meals_per_day between 1 and 8),
  cuisines text[] not null default '{}',
  cooking text not null default 'normal' check (cooking in ('minimal','normal')),
  settings jsonb not null default '{}'::jsonb,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  goal text not null check (goal in ('lose_fat','maintain','build_muscle')),
  activity_level text not null check (activity_level in ('sedentary','light','moderate','active','very_active')),
  current_weight_kg numeric(5,2) not null check (current_weight_kg > 0),
  target_weight_kg numeric(5,2) not null check (target_weight_kg > 0),
  workouts_per_week int not null default 0 check (workouts_per_week between 0 and 14),
  calories int not null check (calories between 500 and 6000),
  protein_g numeric(6,1) not null,
  carbs_g numeric(6,1) not null,
  fat_g numeric(6,1) not null,
  fiber_g numeric(6,1) not null,
  water_ml int not null default 2500,
  custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.meal_categories (
  id text primary key,
  label text not null,
  sort_order int not null,
  default_time time not null
);
insert into public.meal_categories values
  ('breakfast','Breakfast',1,'08:30'),('lunch','Lunch',2,'13:00'),('snack','Snacks',3,'17:00'),('dinner','Dinner',4,'20:00');

-- ───────────────────────── food catalogue (global rows have owner_id null)
create table public.food_items (
  id text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  hindi_name text,
  category text not null,
  state text not null default 'ready' check (state in ('raw','cooked','ready')),
  diet text not null check (diet in ('veg','egg','non_veg')),
  allergens text[] not null default '{}',
  servings jsonb not null default '[]'::jsonb,
  twin_id text,
  twin_cooked_per_raw numeric(5,2),
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((owner_id is null and not is_custom) or (owner_id is not null and is_custom))
);
create index food_items_owner_idx on public.food_items(owner_id);
create index food_items_category_idx on public.food_items(category);
create index food_items_name_trgm on public.food_items using gin (name gin_trgm_ops);

create table public.food_nutrition (
  food_id text primary key references public.food_items(id) on delete cascade,
  calories_per_100g numeric(7,2) not null check (calories_per_100g >= 0),
  protein_g numeric(6,2) not null check (protein_g >= 0),
  carbs_g numeric(6,2) not null check (carbs_g >= 0),
  fat_g numeric(6,2) not null check (fat_g >= 0),
  fiber_g numeric(6,2) not null check (fiber_g >= 0),
  verification text not null default 'estimated' check (verification in ('estimated','user','verified')),
  source text not null default ''
);

create table public.recipes (
  id text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  emoji text not null default '🍽️',
  description text not null default '',
  meals text[] not null default '{}',
  diet text not null check (diet in ('veg','egg','non_veg')),
  servings int not null default 1 check (servings > 0),
  prep_min int not null default 0,
  cook_min int not null default 0,
  difficulty text not null default 'Easy' check (difficulty in ('Easy','Medium')),
  cost_per_serving_inr numeric(7,2),
  image_url text,
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipes_owner_idx on public.recipes(owner_id);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id text not null references public.recipes(id) on delete cascade,
  food_id text not null references public.food_items(id),
  grams numeric(8,1) not null check (grams > 0),
  note text,
  sort_order int not null default 0
);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients(recipe_id);

create table public.recipe_instructions (
  id uuid primary key default gen_random_uuid(),
  recipe_id text not null references public.recipes(id) on delete cascade,
  step_no int not null,
  instruction text not null,
  unique (recipe_id, step_no)
);

-- ───────────────────────── user data
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_on date not null,
  meal_category text not null references public.meal_categories(id),
  food_id text references public.food_items(id) on delete set null,
  recipe_id text references public.recipes(id) on delete set null,
  name text not null,
  grams numeric(8,1) not null check (grams >= 0),
  serving_label text not null default '',
  quantity numeric(8,2) not null default 1,
  calories numeric(8,1) not null check (calories >= 0),
  protein_g numeric(7,1) not null default 0,
  carbs_g numeric(7,1) not null default 0,
  fat_g numeric(7,1) not null default 0,
  fiber_g numeric(7,1) not null default 0,
  estimated boolean not null default true,
  created_at timestamptz not null default now()
);
create index food_logs_user_date_idx on public.food_logs(user_id, logged_on);

create table public.favorite_foods (
  user_id uuid not null references public.profiles(id) on delete cascade,
  food_id text not null references public.food_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, food_id)
);
create table public.favorite_recipes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id text not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(5,2) not null check (weight_kg between 20 and 400),
  created_at timestamptz not null default now(),
  unique (user_id, logged_on)
);
create index weight_logs_user_date_idx on public.weight_logs(user_id, logged_on);

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  measured_on date not null,
  waist_cm numeric(5,1), hips_cm numeric(5,1), chest_cm numeric(5,1), arm_cm numeric(5,1), thigh_cm numeric(5,1),
  created_at timestamptz not null default now()
);
create index body_measurements_user_date_idx on public.body_measurements(user_id, measured_on);

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_on date not null,
  amount_ml int not null check (amount_ml > 0 and amount_ml <= 5000),
  created_at timestamptz not null default now()
);
create index water_logs_user_date_idx on public.water_logs(user_id, logged_on);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_on date not null,
  activity_type text not null,
  duration_min int not null default 0 check (duration_min >= 0),
  steps int not null default 0 check (steps >= 0),
  calories_burned int, -- null = unknown; never estimated server-side
  created_at timestamptz not null default now()
);
create index activity_logs_user_date_idx on public.activity_logs(user_id, logged_on);

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  start_date date not null,
  is_favorite boolean not null default false,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meal_plans_user_idx on public.meal_plans(user_id);

create table public.meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.meal_plans(id) on delete cascade,
  plan_date date not null,
  meal_category text not null references public.meal_categories(id),
  recipe_id text not null references public.recipes(id),
  servings numeric(4,2) not null default 1 check (servings > 0)
);
create index meal_plan_items_plan_idx on public.meal_plan_items(plan_id, plan_date);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'Shopping list',
  created_at timestamptz not null default now()
);
create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  list_id uuid not null references public.shopping_lists(id) on delete cascade,
  name text not null,
  grams numeric(9,1),
  checked boolean not null default false,
  food_id text references public.food_items(id) on delete set null,
  created_at timestamptz not null default now()
);
create index shopping_items_list_idx on public.shopping_list_items(list_id);

create table public.user_streaks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  last_logged_on date,
  updated_at timestamptz not null default now()
);

create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger goals_updated before update on public.user_goals for each row execute function public.set_updated_at();
create trigger food_items_updated before update on public.food_items for each row execute function public.set_updated_at();
create trigger recipes_updated before update on public.recipes for each row execute function public.set_updated_at();
create trigger plans_updated before update on public.meal_plans for each row execute function public.set_updated_at();
create trigger streaks_updated before update on public.user_streaks for each row execute function public.set_updated_at();

-- Create a profile row automatically for each new auth user.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
