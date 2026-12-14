import { useEffect, useMemo, useState } from 'react';
import { addDays, weekStart } from '@/core/dates';
import { programWeek } from '@/core/phases';
import { stepRangeForWeek } from '@/core/walking';
import { dowFromDate, stageDays } from '@/data/workoutPlan';
import { useAppStore } from '@/store/useAppStore';
import { fromDateKey } from '@/core/dates';

/** Re-renders on an interval while `active`. Used for timers. */
export function useNow(intervalMs = 250, active = true): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, active]);
  return now;
}

export function useWeekPlan(today: string) {
  const logs = useAppStore((s) => s.workoutLogs);
  const stageId = useAppStore((s) => s.fitness.stageId);
  return useMemo(() => {
    const start = weekStart(today);
    const days = stageDays(stageId).map((d, i) => {
      const date = addDays(start, i);
      const done = logs.some((l) => l.date === date && l.status === 'completed');
      return { ...d, date, done, isToday: date === today };
    });
    const planned = days.filter((d) => d.kind !== 'rest').length;
    return { days, planned, done: days.filter((d) => d.done && d.kind !== 'rest').length };
  }, [logs, today, stageId]);
}

export function useTodayDow(today: string) {
  return dowFromDate(fromDateKey(today));
}

export function useStepGoal(today: string) {
  const plan = useAppStore((s) => s.plan);
  const override = useAppStore((s) => s.fitness.stepGoalOverride);
  return useMemo(() => {
    const week = plan ? programWeek(plan, today) : 1;
    const range = stepRangeForWeek(week);
    return { ...range, week, goal: override ?? range.goal, custom: override != null };
  }, [plan, override, today]);
}
