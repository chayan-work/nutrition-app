import type { UnitSystem } from './types';

const KG_PER_LB = 0.45359237;
const ML_PER_OZ = 29.5735295625;

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;
export const mlToOz = (ml: number) => ml / ML_PER_OZ;
export const ozToMl = (oz: number) => oz * ML_PER_OZ;

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const totalIn = cm / 2.54;
  let ft = Math.floor(totalIn / 12);
  let inch = Math.round(totalIn - ft * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return { ft, inch };
}
export const ftInToCm = (ft: number, inch: number) => (ft * 12 + inch) * 2.54;

export const round = (n: number, dp = 0) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

export function formatWeight(kg: number, u: UnitSystem['weight'], dp = 1): string {
  return u === 'kg' ? `${round(kg, dp)} kg` : `${round(kgToLb(kg), dp)} lb`;
}
export function formatHeight(cm: number, u: UnitSystem['height']): string {
  if (u === 'cm') return `${round(cm)} cm`;
  const { ft, inch } = cmToFtIn(cm);
  return `${ft}′ ${inch}″`;
}
export function formatVolume(ml: number, u: UnitSystem['volume']): string {
  return u === 'ml' ? `${round(ml)} ml` : `${round(mlToOz(ml), 1)} oz`;
}
/** Convert a displayed weight value back to kg. */
export const weightToKg = (v: number, u: UnitSystem['weight']) => (u === 'kg' ? v : lbToKg(v));
export const kgToWeight = (kg: number, u: UnitSystem['weight']) => (u === 'kg' ? kg : kgToLb(kg));
