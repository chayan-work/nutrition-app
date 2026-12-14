import { useColorScheme } from 'react-native';
import { useAppStore } from '@/store/useAppStore';

const palette = {
  light: {
    bg: '#F6F8F5', card: '#FFFFFF', cardAlt: '#EEF4EE', text: '#14201A', textMuted: '#5E6E64', textFaint: '#93A198',
    border: '#E3EAE4', primary: '#22A55B', primaryDark: '#16804A', primarySoft: '#E1F5E8', onPrimary: '#FFFFFF',
    danger: '#D64545', dangerSoft: '#FBE7E7', warn: '#E0912B', warnSoft: '#FCF0DC', info: '#3B82C4',
    protein: '#E8683B', carbs: '#E0A82B', fat: '#8E6BD1', fiber: '#2E9E6B', water: '#3B9BE0', shadow: '#0B2A18',
  },
  dark: {
    bg: '#0D130F', card: '#172019', cardAlt: '#1D2A21', text: '#EAF2EC', textMuted: '#A3B3A8', textFaint: '#6D7D72',
    border: '#26332A', primary: '#3DD17C', primaryDark: '#2AB868', primarySoft: '#16301F', onPrimary: '#06210F',
    danger: '#FF7A7A', dangerSoft: '#3A1D1D', warn: '#F0A94A', warnSoft: '#35280F', info: '#6AB0F0',
    protein: '#F28A62', carbs: '#EBBE52', fat: '#A98CE6', fiber: '#4CC58A', water: '#5BB6F5', shadow: '#000000',
  },
};

export type Colors = typeof palette.light;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

export function useTheme() {
  const system = useColorScheme();
  const pref = useAppStore((s) => s.settings.theme);
  const isDark = pref === 'system' ? system === 'dark' : pref === 'dark';
  return { colors: isDark ? palette.dark : palette.light, isDark };
}

export const shadow = (c: Colors, isDark: boolean) => ({
  shadowColor: c.shadow,
  shadowOpacity: isDark ? 0.4 : 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: isDark ? 0 : 2,
});

export const MEAL_META: Record<'breakfast' | 'lunch' | 'snack' | 'dinner', { label: string; emoji: string }> = {
  breakfast: { label: 'Breakfast', emoji: '🌅' },
  lunch: { label: 'Lunch', emoji: '☀️' },
  snack: { label: 'Snacks', emoji: '🍎' },
  dinner: { label: 'Dinner', emoji: '🌙' },
};
export const MEAL_ORDER = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
