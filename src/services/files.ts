import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { useAppStore } from '@/store/useAppStore';

/** Copy a picked image into app-private storage so it survives cache clearing. Stays on-device. */
export function persistPhoto(sourceUri: string): string {
  if (Platform.OS === 'web') return sourceUri;
  const dir = new Directory(Paths.document, 'progress-photos');
  if (!dir.exists) dir.create();
  const dest = new File(dir, `${Date.now()}.jpg`);
  new File(sourceUri).copy(dest);
  return dest.uri;
}

export function deletePhotoFile(uri: string) {
  if (Platform.OS === 'web') return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* already gone */ }
}

/** Everything the app stores about the user, as JSON (GDPR-style export). Photos are referenced by path, not embedded. */
export function buildExport() {
  const s = useAppStore.getState();
  return {
    exportedAt: new Date().toISOString(),
    app: 'NutriTrack', version: 1,
    profile: s.profile, targets: s.targets, settings: s.settings,
    foodLogs: s.foodLogs, customFoods: s.customFoods, favoriteFoodIds: s.favoriteFoodIds, favoriteRecipeIds: s.favoriteRecipeIds,
    savedMeals: s.savedMeals, weightLogs: s.weightLogs, waterLogs: s.waterLogs, activityLogs: s.activityLogs,
    measurements: s.measurements, photos: s.photos.map((p) => ({ id: p.id, date: p.date, note: p.note })),
    mealPlans: s.mealPlans, shoppingList: s.shopping,
  };
}

export function exportCsvFoodLog(): string {
  const rows = useAppStore.getState().foodLogs.map((l) =>
    [l.date, l.meal, `"${l.name.replace(/"/g, '""')}"`, l.grams, l.macros.calories, l.macros.protein, l.macros.carbs, l.macros.fat, l.macros.fiber].join(','));
  return ['date,meal,food,grams,calories,protein_g,carbs_g,fat_g,fiber_g', ...rows].join('\n');
}

export async function shareExport(kind: 'json' | 'csv'): Promise<'shared' | 'saved' | 'unsupported'> {
  const body = kind === 'json' ? JSON.stringify(buildExport(), null, 2) : exportCsvFoodLog();
  const name = `nutritrack-export-${new Date().toISOString().slice(0, 10)}.${kind}`;
  if (Platform.OS === 'web') {
    const blob = new Blob([body], { type: kind === 'json' ? 'application/json' : 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    return 'saved';
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(body);
  if (!(await Sharing.isAvailableAsync())) return 'unsupported';
  await Sharing.shareAsync(file.uri, { mimeType: kind === 'json' ? 'application/json' : 'text/csv', dialogTitle: 'Export NutriTrack data' });
  return 'shared';
}
