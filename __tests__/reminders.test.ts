import { horizonDays, MAX_PENDING, parseHHMM, planReminders, remindersPerDay, waterHours, type ReminderConfig, type ReminderState } from '@/core/reminders';

const cfg: ReminderConfig = {
  water: true, waterEveryHours: 2, meals: true, mealTimes: { breakfast: '08:30', lunch: '13:00', snack: '17:00', dinner: '20:00' }, weighIn: false, weighInTime: '07:30',
};
const base: ReminderState = { mealsPerDay: 4, mealsLogged: {}, waterMlByDate: {}, waterGoalMl: 2500, weighedDates: [] };
const morning = new Date(2026, 10, 23, 6, 0, 0); // Mon 23 Nov 2026, 06:00

describe('reminder planning', () => {
  it('parses times strictly', () => {
    expect(parseHHMM('8:30')).toEqual({ hour: 8, minute: 30 });
    expect(parseHHMM('25:00')).toBeNull();
    expect(parseHHMM('abc')).toBeNull();
  });
  it('water runs 8:00–21:00 only', () => {
    expect(waterHours(2)).toEqual([8, 10, 12, 14, 16, 18, 20]);
    expect(waterHours(0.2)[0]).toBe(8);
  });
  it('stays under the iOS pending-notification cap', () => {
    const list = planReminders(morning, cfg, base);
    expect(list.length).toBeLessThanOrEqual(MAX_PENDING);
    expect(horizonDays(cfg, 4)).toBeGreaterThanOrEqual(2);
    expect(remindersPerDay(cfg, 4)).toBe(11);
  });
  it('only schedules the meals the user eats (3 meals/day → no snack)', () => {
    const meals = planReminders(morning, cfg, { ...base, mealsPerDay: 3 }).filter((r) => r.data.kind === 'meal').map((r) => r.data.meal);
    expect(meals).not.toContain('snack');
    expect(meals).toContain('breakfast');
  });
  it('skips a meal already logged today but not tomorrow', () => {
    const list = planReminders(morning, cfg, { ...base, mealsLogged: { '2026-11-23': ['breakfast'] } }).filter((r) => r.data.meal === 'breakfast');
    expect(list.map((r) => r.at.getDate())).not.toContain(23);
    expect(list.map((r) => r.at.getDate())).toContain(24);
  });
  it('stops water reminders for today once the goal is reached, resumes tomorrow', () => {
    const list = planReminders(morning, cfg, { ...base, waterMlByDate: { '2026-11-23': 2600 } }).filter((r) => r.data.kind === 'water');
    expect(list.some((r) => r.at.getDate() === 23)).toBe(false);
    expect(list.some((r) => r.at.getDate() === 24)).toBe(true);
  });
  it('never schedules reminders in the past', () => {
    const noon = new Date(2026, 10, 23, 14, 30, 0);
    const today = planReminders(noon, cfg, base).filter((r) => r.at.getDate() === 23);
    expect(today.every((r) => r.at.getTime() > noon.getTime())).toBe(true);
    expect(today.some((r) => r.data.meal === 'breakfast')).toBe(false);
  });
  it('skips today’s weigh-in when already weighed, and routes taps correctly', () => {
    const c = { ...cfg, water: false, meals: false, weighIn: true };
    expect(planReminders(morning, c, { ...base, weighedDates: ['2026-11-23'] }).some((r) => r.at.getDate() === 23)).toBe(false);
    const meal = planReminders(morning, cfg, base).find((r) => r.data.kind === 'meal')!;
    expect(meal.data.route).toBe('/food/search');
    expect(planReminders(morning, cfg, base).find((r) => r.data.kind === 'water')!.data.route).toBe('/water');
  });
  it('plans nothing when everything is off', () => {
    expect(planReminders(morning, { ...cfg, water: false, meals: false }, base)).toEqual([]);
  });
});
