import { addDays } from './dates';

/** Consecutive days with at least one food entry. Today not yet logged does not break a streak that ran through yesterday. */
export function computeStreak(loggedDates: Iterable<string>, today: string): { current: number; longest: number } {
  const set = new Set(loggedDates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) { current++; cursor = addDays(cursor, -1); }

  const sorted = [...set].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { current, longest };
}
