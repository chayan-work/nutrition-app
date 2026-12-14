import { RECIPES, recipeNutrition, type Recipe } from '@/data/recipes';
import { mealForHour } from './dates';
import { rankRecipes, type RankedRecipe } from './recommend';
import { computeBudget, validateTargets } from './nutrition';
import type { Macros, MealType, Profile, Targets } from './types';

export interface AssistantContext {
  profile: Profile;
  targets: Targets;
  consumed: Macros;
  loggedToday: string[];
  hour: number;
}

export interface AssistantReply { text: string; recipeIds: string[] }

const MEAL_WORDS: [RegExp, MealType][] = [
  [/breakfast|morning/, 'breakfast'], [/lunch|afternoon/, 'lunch'], [/snack|evening|munch|hungry between/, 'snack'], [/dinner|supper|night/, 'dinner'],
];
const FOOD_HINTS = ['egg', 'eggs', 'cucumber', 'paneer', 'chicken', 'dal', 'rajma', 'chole', 'chickpea', 'chickpeas', 'sprouts', 'curd', 'spinach', 'palak', 'oats', 'rice', 'roti', 'tomato', 'onion', 'soya', 'potato', 'banana', 'milk', 'moong', 'besan', 'fish', 'tofu', 'mushroom'];

const fmt = (n: number) => Math.round(n).toLocaleString();

const mealForNow = mealForHour;

function recipeLines(ranked: RankedRecipe[], n = 3): string {
  return ranked.slice(0, n).map((r) =>
    `• ${r.recipe.emoji} ${r.recipe.name}: ~${fmt(r.nutrition.calories)} kcal, ${fmt(r.nutrition.protein)} g protein, ${r.recipe.prepMin + r.recipe.cookMin} min`).join('\n');
}

export function extractIngredients(q: string): string[] {
  const l = q.toLowerCase();
  return FOOD_HINTS.filter((f) => new RegExp(`\\b${f}\\b`).test(l)).map((f) => (f === 'eggs' ? 'egg' : f === 'chickpeas' ? 'chickpea' : f));
}

export function extractCalories(q: string): number | null {
  const m = q.replace(/,/g, '').match(/(\d{2,4})\s*(?:k?cal|calories|kcal)/i);
  return m ? Number(m[1]) : null;
}

export function answerLocally(question: string, ctx: AssistantContext, recipes: Recipe[] = RECIPES): AssistantReply {
  const q = question.toLowerCase();
  const { profile, targets, consumed } = ctx;
  const budget = computeBudget(consumed, targets);
  const remainingKcal = extractCalories(q) ?? budget.remaining.calories;
  const remainingProtein = budget.remaining.protein;
  const meal = MEAL_WORDS.find(([re]) => re.test(q))?.[1];
  const have = extractIngredients(q);
  const query = { profile, remaining: { calories: remainingKcal, protein: remainingProtein }, have: have.length ? have : undefined };

  // Ingredient-driven recipe request
  if (have.length && /recipe|make|cook|using|with|have/.test(q)) {
    const ranked = rankRecipes(recipes, { profile, have, remaining: { calories: Math.max(remainingKcal, 300), protein: remainingProtein } });
    if (!ranked.length) return { text: `I couldn't find a recipe in your library matching ${have.join(' + ')} that fits your diet and allergies. Try a different ingredient or browse Recipes.`, recipeIds: [] };
    return { text: `Using ${have.join(' + ')}, these fit your diet and allergies:\n${recipeLines(ranked)}\n\nOpen one to adjust servings or add it to your diary.`, recipeIds: ranked.slice(0, 3).map((r) => r.recipe.id) };
  }

  if (/balanced|balance|how am i doing|am i on track|my diet/.test(q)) {
    const lines: string[] = [];
    if (consumed.calories === 0) return { text: 'You haven\'t logged anything today yet, so I can\'t judge your balance. Log your meals and ask again.', recipeIds: [] };
    lines.push(`Today so far: ${fmt(consumed.calories)} of ${fmt(targets.calories)} kcal.`);
    const p = budget.pct;
    const flag = (name: string, v: number, lowAt: number, hiAt: number) => (v < lowAt ? `${name} is low (${Math.round(v * 100)}% of target)` : v > hiAt ? `${name} is high (${Math.round(v * 100)}%)` : `${name} is on track (${Math.round(v * 100)}%)`);
    lines.push(`• ${flag('Protein', p.protein, 0.6, 1.3)}`, `• ${flag('Carbs', p.carbs, 0.4, 1.25)}`, `• ${flag('Fat', p.fat, 0.4, 1.3)}`, `• ${flag('Fiber', p.fiber, 0.4, 1.5)}`);
    lines.push('Note: judge the day once it is complete. Mid-day numbers are naturally partial.');
    return { text: lines.join('\n'), recipeIds: [] };
  }

  if (/protein/.test(q) && /(reach|hit|get|more|target|need|low|enough)/.test(q)) {
    if (remainingProtein <= 0) return { text: `You've already reached your ${fmt(targets.protein)} g protein target today. 🎉`, recipeIds: [] };
    const ranked = rankRecipes(recipes, { ...query, meal: meal ?? mealForNow(ctx.hour) });
    const top = ranked.length ? ranked : rankRecipes(recipes, query);
    const veg = profile.diet === 'veg';
    return {
      text: `You have about ${fmt(remainingProtein)} g protein left with ${fmt(budget.remaining.calories)} kcal remaining.\n` +
        `Efficient sources for you: ${veg ? 'paneer (low-fat), Greek yogurt/curd, moong dal, soya chunks, sprouts, sattu' : 'chicken breast, eggs/egg whites, paneer, curd, dal, soya chunks'}.\n` +
        (top.length ? `Meals that help:\n${recipeLines(top)}` : ''),
      recipeIds: top.slice(0, 3).map((r) => r.recipe.id),
    };
  }

  if (/week|meal plan|7.?day/.test(q) && /plan/.test(q)) {
    return { text: `I can build a 7-day plan around ${fmt(targets.calories)} kcal and ${fmt(targets.protein)} g protein using ${profile.diet === 'veg' ? 'vegetarian' : profile.diet === 'egg' ? 'vegetarian + egg' : 'your'} Indian meals, respecting allergies. Open the Meal Planner and tap "Generate plan". You can swap meals, change servings and build a shopping list from it.`, recipeIds: [] };
  }

  if (/hungry|hunger|cravings?|reduce calories|cut calories|feel full|fuller|satiety/.test(q)) {
    return {
      text: 'To cut calories without feeling hungry:\n• Anchor each meal on protein (dal, eggs, paneer, chicken, curd): it is the most filling macro.\n• Fill half the plate with vegetables or salad (high volume, few calories).\n• Choose high-fibre carbs: roti over white rice, dal, chickpeas, sprouts.\n• Measure cooking oil (1 tsp = ~45 kcal). It is the easiest hidden calorie.\n• Drink water or chaas before meals and keep sweet drinks/chai sugar low.\n• Keep the deficit moderate; very low calories backfire with muscle loss and rebound eating.',
      recipeIds: [],
    };
  }

  if (/calorie|kcal|remaining|left|dinner|lunch|breakfast|snack|what should i eat|suggest|recipe|meal/.test(q)) {
    const target = meal ?? mealForNow(ctx.hour);
    if (remainingKcal < 120) return { text: `You have only ${fmt(Math.max(remainingKcal, 0))} kcal left. Something light like cucumber-tomato salad, buttermilk or a fruit fits. Or call it a day: one slightly-over day won't change your weekly trend.`, recipeIds: [] };
    const ranked = rankRecipes(recipes, { ...query, meal: target });
    const pool = ranked.filter((r) => r.fitsCalories);
    const final = pool.length ? pool : ranked;
    if (!final.length) return { text: 'I could not find a matching recipe for that. Try asking with a different meal or ingredient.', recipeIds: [] };
    return {
      text: `With ~${fmt(remainingKcal)} kcal and ${fmt(Math.max(remainingProtein, 0))} g protein to go, ideas for ${target}:\n${recipeLines(final)}`,
      recipeIds: final.slice(0, 3).map((r) => r.recipe.id),
    };
  }

  if (/safe|too low|unsafe|1200|1000|crash|extreme|fast/.test(q)) {
    const r = validateTargets(targets, profile);
    return { text: r.messages.length ? `About your targets:\n${r.messages.map((m) => `• ${m}`).join('\n')}` : `Your ${fmt(targets.calories)} kcal / ${fmt(targets.protein)} g protein target looks reasonable for your profile. Avoid crash diets: steady loss of about 0.5 to 1% of bodyweight per week preserves muscle.`, recipeIds: [] };
  }

  return {
    text: 'I can help with:\n• "What should I eat for dinner?"\n• "I have 500 calories remaining. Suggest a meal."\n• "How can I reach my protein target?"\n• "Suggest a recipe using eggs and cucumber"\n• "Is my current diet balanced?"\n• "Suggest a weekly Indian meal plan"\n• "How can I reduce calories without feeling hungry?"',
    recipeIds: [],
  };
}

export function contextForCloud(ctx: AssistantContext) {
  const b = computeBudget(ctx.consumed, ctx.targets);
  return {
    goal: ctx.profile.goal, diet: ctx.profile.diet, allergies: ctx.profile.allergies, dislikes: ctx.profile.dislikes,
    cuisines: ctx.profile.cuisines, cooking: ctx.profile.cooking, weightKg: ctx.profile.weightKg, targetWeightKg: ctx.profile.targetWeightKg,
    age: ctx.profile.age, gender: ctx.profile.gender,
    targets: { calories: ctx.targets.calories, protein: ctx.targets.protein, carbs: ctx.targets.carbs, fat: ctx.targets.fat, fiber: ctx.targets.fiber },
    consumedToday: ctx.consumed, remainingToday: b.remaining, loggedToday: ctx.loggedToday.slice(0, 30),
    localHour: ctx.hour,
    recipeLibrary: RECIPES.map((r) => ({ id: r.id, name: r.name, kcal: Math.round(recipeNutrition(r).perServing.calories), protein: Math.round(recipeNutrition(r).perServing.protein), diet: r.diet })),
  };
}
