/**
 * Food-logging input methods. Each method yields *candidates* that the user must confirm before anything is written to the diary.
 * Only `manual` search is fully local. `photo` works only when a backend is configured (Edge Function `analyze-meal`);
 * barcode and voice are declared but unavailable, so the UI can show an honest "coming soon" instead of a fake button.
 */
import { isCloudConfigured, supabase } from './supabase';

export interface FoodCandidate { name: string; estimatedGrams: number; confidence: 'low' | 'medium' | 'high' }

export interface LoggingMethod {
  id: 'manual' | 'photo' | 'barcode' | 'voice';
  label: string;
  available: boolean;
  unavailableReason?: string;
}

export const LOGGING_METHODS: LoggingMethod[] = [
  { id: 'manual', label: 'Search', available: true },
  { id: 'photo', label: 'Photo', available: isCloudConfigured, unavailableReason: 'Needs the cloud backend (Supabase + AI function). See README.' },
  { id: 'barcode', label: 'Barcode', available: false, unavailableReason: 'Not built yet. A food-barcode database integration is required.' },
  { id: 'voice', label: 'Voice', available: false, unavailableReason: 'Not built yet. Needs a speech-to-text integration.' },
];

/** Sends a meal photo to the secure backend and returns *unconfirmed* candidates. */
export async function analyzeMealPhoto(base64Jpeg: string): Promise<FoodCandidate[]> {
  if (!supabase) throw new Error('Photo analysis requires the cloud backend.');
  const { data, error } = await supabase.functions.invoke('analyze-meal', { body: { imageBase64: base64Jpeg } });
  if (error) throw error;
  const items = (data as { items?: FoodCandidate[] })?.items;
  if (!Array.isArray(items)) throw new Error('Unexpected response from photo analysis.');
  return items.filter((i) => i && typeof i.name === 'string' && Number.isFinite(i.estimatedGrams)).slice(0, 12);
}
