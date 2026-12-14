# NutriTrack: fitness, nutrition & body-transformation app (Expo)

Calorie/macro tracking with an Indian food database, goal-aware recipes, weekly-average weight tracking, meal planning,
and an AI nutrition assistant. Expo SDK 58 · React Native · TypeScript · Expo Router · Zustand · TanStack Query ·
Supabase · React Hook Form + Zod · Reanimated.

> **How this was built:** NutriTrack is an AI-assisted project, built with Claude Code and
> VS Code as a learning and portfolio project.

## Quick start

```bash
npm install
cp .env.example .env     # optional: leave blank to run fully local
npx expo start           # press i / a / w, or scan with Expo Go
npm test                 # unit tests (nutrition math, forecasting, data integrity, recommender, planner)
npm run typecheck
```

**Without Supabase keys the app runs in local mode**: everything works and persists on-device (AsyncStorage). With keys
you get accounts, cloud sync and the AI functions.

## What's real vs. what's not

| Area | Status |
|---|---|
| Onboarding, BMI/BMR/TDEE, calorie + macro targets, safety validation | Working, unit-tested |
| Food diary, search (aliases: chapati/dahi/anda…), serving sizes, raw↔cooked twins, custom foods, favourites, saved meals | Working |
| Dashboard (calorie ring, macros, meals, water, steps, weight trend, streak) | Working, derived from logged data |
| Recipes (24), categories, filters, ingredient search, servings scaling, shopping list, add-to-diary | Working |
| Weight tracking: weekly averages, 7-day trend, forecast, adherence, measurements, private photos | Working |
| Meal planner (generate, swap, servings, copy day, favourites, shopping list) | Working; **rule-based**, not an LLM |
| Assistant | With Supabase + `ANTHROPIC_API_KEY` secret: LLM via Edge Function. Otherwise a **rule-based** engine on your real data (labelled in the UI) |
| **Workout tab**: weekly plan (Mon–Sun), 29-exercise library (bodyweight, 3 kg/5 kg dumbbells, walkpad only), per-exercise sets/reps/weight/rest customisation, beginner mode | Working |
| **Guided session**: set-by-set tracking, rest timer, timed holds, pause/resume, "feel unwell → stop", form rating, finish summary, history, PRs | Working (session state persists across app restarts) |
| **Progression**: suggests +reps, then 3 → 5 kg, only after 2 clean sessions with *solid* form; never on poor form | Working, unit-tested |
| **Walkpad tracker**: duration/speed/distance/(incline if your walkpad has it)/steps/calories, weekly history, step-goal ladder (3–4k → 8–10k), streak | Working; steps & calories are manual or *estimated* (ACSM walking equation, ±25%) |
| **3-phase plan** (Fat loss → Maintenance → Lean muscle): milestone suggestions, measured/formula maintenance estimate, gradual calorie step-up, surplus 100–300 kcal, protein 1.6–2.2 g/kg | Working, unit-tested. Never switches automatically; you review targets first |
| **Weekly check-in** with data-driven feedback; progress dashboard (weekly-average based), before/after photos | Working |
| Photo food logging | Works only with the backend (`analyze-meal`); always requires user confirmation. Estimates, not measurements |
| Barcode, voice logging | **Not built.** Declared in `src/services/logging.ts` as unavailable |
| **Apple Health** (read-only: steps, active energy, distance, exercise min, weight, resting HR) | Implemented, **iOS development build only** (not in Expo Go). Logic unit-tested; not yet run on a device. See below |
| Android Health Connect | **Not built** |
| Reminders (meals, water, weigh-in) | Local scheduled notifications (`expo-notifications`), no server needed. Skip meals already logged and water once the goal is met, follow your meals-per-day, open the right screen when tapped, test button in Profile → Notifications. iOS/Android; not web. Not *remote* push (see below) |
| Progress photos | Stored on-device only; never uploaded |

### Nutrition data honesty
All 100+ foods are marked **estimated** (approximate IFCT/USDA-range values entered by hand, *not lab-verified*), the UI
says so, and a test asserts none is labelled `verified`. Recipe nutrition is computed from ingredient weights. Replace/extend
via `src/data/foods.ts` then `npm run gen:seed`. Prices (₹/serving) are rough estimates.

### Safety
Calorie floors (1,200 F/other, 1,500 M), >1 %/week loss warnings, under-18 and protein sanity checks are **validated, never enforced**:
users see warnings and decide. This is not medical advice.

## Notifications
Reminders are **local** notifications scheduled on the device in a rolling window (sized to stay under iOS's 64-pending limit) and refreshed on every foreground and whenever you log food/water/weight. That is why they can skip things you've already done. Trade-off: if you don't open the app for several days the window runs out, so reminders pause until the next open.
**Remote push** (a server sending notifications) is not implemented and isn't needed for reminders. It would require an Expo push token, an EAS project id, a development build (Expo Go on Android no longer supports it) and a backend to send; add it only for server-triggered messages (e.g. coach messages).

## Apple Health (iPhone)
HealthKit is native code, so it **does not work in Expo Go**. In Expo Go the app runs normally and *Profile → Apple Health* explains this.
To enable it:
1. Set a unique `ios.bundleIdentifier` in `app.json` (the placeholder `com.example.nutritrack` won't work) that belongs to your Apple Developer account.
2. `npx eas-cli build --profile development --platform ios` (Expo account + Apple Developer account; registers your device), install the build.
3. `npx expo start --dev-client`, then Profile → Apple Health → **Connect**.

How it behaves: reads the last 14 days of steps/active energy/distance/exercise minutes (daily statistics, which Apple de-duplicates across iPhone and Watch), optionally imports body weight, and syncs on launch and when the app returns to the foreground. Health step totals **replace** manual steps for the same day (no double counting); Health active energy is shown as measured, app estimates keep the "~". The app never writes to Health. Apple doesn't reveal which categories you denied, so empty data points you to Settings → Health → Data Access.

## Workout programme: staged, built for someone starting weak
Every strength session is built to run **about 45 minutes**: a 10-minute walkpad walk as the first part of the warm-up, dynamic mobility, 6–8 exercises, then stretching. Four stages, always changed manually (the app only *suggests* moving up):
1. **Foundation** (~3 weeks): 3 short full-body sessions, 2 easy sets, easier variations (sit-to-stand, incline push-up, bird-dog, dead bug), short easy walks, plenty of rest.
2. **Base strength** (~4 weeks): 3 full-body sessions, third set added, longer walks.
3. **Build** (~4 weeks): 4 strength days (lower / upper / back + shoulders / full body).
4. **Strength**: the full Mon–Sun schedule (lower, upper, walk + mobility, back + shoulders, full body, active recovery, rest).

Built-in safeguards: effort kept moderate, a **deload week every 4th week**, a **Gentle mode**, a **"Not feeling your best?" gentle session** (rest completely with fever/chest symptoms), and advice to see a doctor about persistent weakness or frequent infections (vitamin D, B12, iron, thyroid are common questions to ask about; the app cannot diagnose). Progression happens in reps and easier-to-harder variations because you only have 3 kg and 5 kg dumbbells; once 5 kg feels light the app suggests slower tempo and pauses instead. Moving up is suggested only after the minimum weeks, ≥70% of sessions done over two weeks and no "shaky" form.

## Safety design (fitness + nutrition)
- **1,350 kcal is a *starter*, not a prescription.** For 27 y / 154 cm / 77 kg it is below the 1,500 kcal male floor and implies ~1% bodyweight/week, so the app flags it (caution) but lets you decide.
- **77 → 65 kg in 90 days needs ~1.2%/week**, above the usual ≤1% guideline. The Plan screen says so, shows what pace is sustainable (~4–8 kg in 90 days), and forecasts the real date from your weekly-average trend. Day 90 is a checkpoint, not a deadline.
- Exercise calories are **estimates** (MET / ACSM), always shown with "~". Rest days, beginner mode (2 sets for weeks 1–2), a "stop, I feel unwell" button, and a medical-advice banner are built in.
- Dietary exclusions (paneer, tofu, oats, sattu, protein powder, puffed rice) are applied to recipes, search, the planner and the assistant. Edit them in Profile → Dietary preferences.
- Exercise demos: every one of the 29 exercises has an **original animated stick-figure demonstration** (vector, offline, dark-mode aware; `src/core/figure.ts` + `src/data/animations.ts`), shown in the exercise screen and live during workouts, drawn with the dumbbell weight you selected. They are illustrations, not recorded video; no third-party GIFs are bundled. Each exercise also has written instructions and a "Search a demo video" link (YouTube). `npx tsx scripts/figure-sheet.ts out.html` renders a contact sheet of all poses for review.

## Architecture

```
src/app/            Expo Router routes (tabs: Home, Food, Recipes, Progress, Profile + stack screens)
src/core/           Pure domain logic (no React): nutrition, safety, forecast, planner, recommend, search, units,
                    phases (plan/milestones/maintenance), workout engine, walking, check-in advice
src/data/           Food database, recipes, exercise library, weekly workout plan (foods/recipes also seed the DB)
src/store/          Zustand store, persisted (local-first)
src/services/       supabase, auth, sync, assistant, notifications, health, files/export, logging methods
src/features/       Onboarding schema, progress sections, settings sections
src/components/     UI kit, charts (SVG), recipe/food rows
supabase/           migrations (schema, RLS, seed), Edge Functions (assistant, analyze-meal, delete-account)
```

**Local-first sync:** the store is the source of truth; when signed in, `services/sync.ts` pulls once (union-merge by id) and
pushes debounced deltas (upsert/delete). Conflict policy is simple (last write wins per row).

## Supabase setup

1. Create a project; put URL + anon key in `.env`.
2. `supabase link && supabase db push` applies `supabase/migrations/*` (schema, RLS, seed of 104 foods and 33 recipes, fitness tables: `user_plans`, `workout_sessions`, `weekly_checkins`, walking columns on `activity_logs`).
   `npm run gen:seed` regenerates the seed after you edit `src/data`.
3. AI (optional): `supabase secrets set ANTHROPIC_API_KEY=… [ANTHROPIC_MODEL=…]` then
   `supabase functions deploy assistant analyze-meal delete-account`. **The key never ships in the app.**
4. Auth → enable email/password.

The schema covers all required tables with FKs, indexes, timestamps, and RLS (every user table limited to `auth.uid()`;
global food/recipe rows are read-only to clients; private `progress-photos` bucket policy included). The migrations and an
RLS isolation check were verified against Postgres 16 with stubbed Supabase auth.

## EAS

`eas.json` has development / preview / production profiles. `npx eas-cli build --profile preview`. Set `extra.eas.projectId`
via `eas init`, and replace the placeholder bundle ids in `app.json`.

## Known limitations / next steps
- Not yet verified on a physical iOS/Android device (verified in the web build + type checks + unit tests).
- Edge Functions are untested against live services (no Deno/Supabase CLI in the dev environment); add rate limiting before launch.
- Add a real nutrition source (IFCT/USDA/FSSAI) and barcode lookup; Health Connect/HealthKit native modules.
- Accessibility pass: labels/roles are set on controls; run a screen-reader audit on device.
