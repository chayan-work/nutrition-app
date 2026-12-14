import { cmToFtIn, formatHeight, formatVolume, formatWeight, ftInToCm, kgToLb, lbToKg, mlToOz, ozToMl } from '@/core/units';
import { addDays, daysBetween, lastNDays, toDateKey, weekStart } from '@/core/dates';

describe('units', () => {
  it('round-trips weight', () => {
    expect(lbToKg(kgToLb(72.5))).toBeCloseTo(72.5, 6);
    expect(kgToLb(1)).toBeCloseTo(2.2046, 3);
  });
  it('converts height', () => {
    expect(cmToFtIn(180)).toEqual({ ft: 5, inch: 11 });
    expect(cmToFtIn(182.9)).toEqual({ ft: 6, inch: 0 });
    expect(ftInToCm(5, 11)).toBeCloseTo(180.34, 1);
  });
  it('converts volume', () => {
    expect(ozToMl(mlToOz(250))).toBeCloseTo(250, 6);
  });
  it('formats', () => {
    expect(formatWeight(70, 'kg')).toBe('70 kg');
    expect(formatWeight(70, 'lb')).toBe('154.3 lb');
    expect(formatHeight(180, 'ft')).toBe('5′ 11″');
    expect(formatVolume(250, 'ml')).toBe('250 ml');
  });
});

describe('dates', () => {
  it('formats and shifts local dates', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(daysBetween('2026-01-01', '2026-01-31')).toBe(30);
  });
  it('finds Monday week starts', () => {
    expect(weekStart('2026-11-21')).toBe('2026-11-16'); // Saturday -> Monday
    expect(weekStart('2026-11-16')).toBe('2026-11-16');
  });
  it('builds trailing ranges', () => {
    expect(lastNDays(3, '2026-03-02')).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
  });
});
