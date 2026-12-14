-- Row Level Security: every user-owned table is private to auth.uid().
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','user_goals','food_logs','favorite_foods','favorite_recipes','weight_logs','body_measurements',
    'water_logs','activity_logs','meal_plans','meal_plan_items','shopping_lists','shopping_list_items','user_streaks'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles keyed by id; all others by user_id
create policy profiles_own on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array[
    'user_goals','food_logs','favorite_foods','favorite_recipes','weight_logs','body_measurements',
    'water_logs','activity_logs','meal_plans','meal_plan_items','shopping_lists','shopping_list_items','user_streaks'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_own', t);
  end loop;
end $$;

-- Reference data
alter table public.meal_categories enable row level security;
create policy meal_categories_read on public.meal_categories for select to authenticated using (true);

-- Foods: global (owner null) readable by all signed-in users; custom foods only by owner.
alter table public.food_items enable row level security;
create policy food_items_read on public.food_items for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy food_items_write on public.food_items for insert to authenticated
  with check (owner_id = (select auth.uid()) and is_custom);
create policy food_items_update on public.food_items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and is_custom);
create policy food_items_delete on public.food_items for delete to authenticated
  using (owner_id = (select auth.uid()));

alter table public.food_nutrition enable row level security;
create policy food_nutrition_read on public.food_nutrition for select to authenticated
  using (exists (select 1 from public.food_items f where f.id = food_id and (f.owner_id is null or f.owner_id = (select auth.uid()))));
create policy food_nutrition_write on public.food_nutrition for all to authenticated
  using (exists (select 1 from public.food_items f where f.id = food_id and f.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.food_items f where f.id = food_id and f.owner_id = (select auth.uid())));

-- Recipes: same ownership model, children follow their parent.
alter table public.recipes enable row level security;
create policy recipes_read on public.recipes for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy recipes_write on public.recipes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and is_custom);

alter table public.recipe_ingredients enable row level security;
create policy recipe_ingredients_read on public.recipe_ingredients for select to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and (r.owner_id is null or r.owner_id = (select auth.uid()))));
create policy recipe_ingredients_write on public.recipe_ingredients for all to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = (select auth.uid())));

alter table public.recipe_instructions enable row level security;
create policy recipe_instructions_read on public.recipe_instructions for select to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and (r.owner_id is null or r.owner_id = (select auth.uid()))));
create policy recipe_instructions_write on public.recipe_instructions for all to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = (select auth.uid())));

-- Private bucket for progress photos: objects live under "<user id>/...".
insert into storage.buckets (id, name, public) values ('progress-photos', 'progress-photos', false) on conflict do nothing;
create policy progress_photos_own on storage.objects for all to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
