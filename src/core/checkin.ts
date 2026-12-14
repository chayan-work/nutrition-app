import { assessLossRate } from './forecast';

export interface CheckInInputs {
  weekAvgKg: number | null;
  prevWeekAvgKg: number | null;
  weightKg: number;
  goal: 'lose_fat' | 'maintain' | 'build_muscle';
  avgCalories: number | null;
  targetCalories: number;
  avgProtein: number | null;
  targetProtein: number;
  workoutsDone: number;
  workoutsPlanned: number;
  avgSteps: number | null;
  stepGoal: number;
  energy: number; hunger: number; sleep: number;
  loggedDays: number;
}

export interface Advice { tone: 'good' | 'info' | 'warn'; text: string }

/** Plain-language feedback from one week of data. Conservative: never recommends crash dieting or big cuts. */
export function checkInAdvice(i: CheckInInputs): Advice[] {
  const out: Advice[] = [];
  const change = i.weekAvgKg != null && i.prevWeekAvgKg != null ? i.weekAvgKg - i.prevWeekAvgKg : null;
  if (change == null) out.push({ tone: 'info', text: 'Not enough weekly averages yet to judge the trend. Keep weighing in 3+ times a week.' });
  else if (i.goal === 'lose_fat') {
    const a = assessLossRate(change, i.weightKg);
    if (a === 'too_fast') out.push({ tone: 'warn', text: `Weekly average dropped ${Math.abs(change).toFixed(2)} kg. That is faster than ~1% of bodyweight. Add 100–200 kcal a day to protect muscle and energy.` });
    else if (a === 'good') out.push({ tone: 'good', text: `Weekly average ${change < 0 ? 'down' : 'up'} ${Math.abs(change).toFixed(2)} kg. A sustainable pace; keep going.` });
    else if (a === 'slow') out.push({ tone: 'info', text: 'Slow but moving. Water retention hides fat loss for weeks; judge over 2–3 weeks.' });
    else out.push({ tone: 'info', text: i.loggedDays >= 5 ? 'Weekly average is flat. First check portion/oil accuracy and add some walking before cutting calories further.' : 'Weekly average is flat, but few days were logged, so it is hard to tell why. Log more days next week.' });
  } else if (i.goal === 'build_muscle' && change != null) {
    if (change > 0.35) out.push({ tone: 'warn', text: 'Gaining faster than ~0.25–0.35 kg a week is mostly fat. Trim about 100 kcal.' });
    else if (change < 0.05) out.push({ tone: 'info', text: 'Weight is not rising. Add about 100 kcal if strength is also stalling.' });
    else out.push({ tone: 'good', text: 'A lean rate of gain. Keep progressing your lifts.' });
  } else if (change != null) {
    out.push(Math.abs(change) <= 0.4 ? { tone: 'good', text: 'Weight is stable, which is the goal of maintenance.' } : { tone: 'info', text: `Weekly average moved ${change.toFixed(2)} kg; nudge calories by ~100 in the opposite direction if it continues.` });
  }
  if (i.avgProtein != null && i.avgProtein < i.targetProtein * 0.8) out.push({ tone: 'info', text: `Protein averaged ${Math.round(i.avgProtein)} g vs a ${i.targetProtein} g target. Eggs, chicken, dal, chana and curd are good affordable sources.` });
  if (i.avgCalories != null && i.avgCalories < i.targetCalories * 0.8 && i.goal === 'lose_fat') out.push({ tone: 'warn', text: 'You are eating well below target on average. Under-eating costs muscle and energy and often backfires.' });
  if (i.workoutsPlanned > 0) {
    if (i.workoutsDone >= i.workoutsPlanned) out.push({ tone: 'good', text: `All ${i.workoutsPlanned} planned workouts done. Excellent consistency.` });
    else if (i.workoutsDone < i.workoutsPlanned / 2) out.push({ tone: 'info', text: `${i.workoutsDone} of ${i.workoutsPlanned} workouts done. Aim for consistency over intensity; shorter sessions still count.` });
  }
  if (i.avgSteps != null && i.avgSteps < i.stepGoal * 0.6) out.push({ tone: 'info', text: `Steps averaged ${Math.round(i.avgSteps).toLocaleString()} vs a ${i.stepGoal.toLocaleString()} goal. Adding a short walk after meals helps.` });
  if (i.energy <= 2 || i.sleep <= 2) out.push({ tone: 'warn', text: 'Low energy or poor sleep: ease training intensity this week and make sleep a priority. If you feel dizzy or unwell, rest and consider medical advice.' });
  if (i.hunger >= 4 && i.goal === 'lose_fat') out.push({ tone: 'info', text: 'High hunger: add more protein and vegetables (volume), and consider a smaller deficit.' });
  return out;
}
