import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** True only when real env values are present. Without them the app runs in local-only mode. */
export const isCloudConfigured = Boolean(url && anon && !url.includes('YOUR-PROJECT') && !anon.includes('YOUR-ANON'));

export const supabase = isCloudConfigured
  ? createClient(url!, anon!, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;
