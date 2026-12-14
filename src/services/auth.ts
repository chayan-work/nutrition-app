import { z } from 'zod';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from './supabase';

export const credentialsSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});
export type Credentials = z.infer<typeof credentialsSchema>;

function requireClient() {
  if (!supabase) throw new Error('Cloud sync is not configured. Continue as guest, or add Supabase keys (see README).');
  return supabase;
}

export async function signUp({ email, password }: Credentials): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await requireClient().auth.signUp({ email, password });
  if (error) throw error;
  if (data.session?.user) {
    useAppStore.getState().setAuth({ userId: data.session.user.id, email: data.session.user.email ?? email, mode: 'cloud' });
    return { needsConfirmation: false };
  }
  return { needsConfirmation: true };
}

export async function signIn({ email, password }: Credentials): Promise<void> {
  const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  useAppStore.getState().setAuth({ userId: data.user.id, email: data.user.email ?? email, mode: 'cloud' });
}

export async function resetPassword(email: string): Promise<void> {
  const { error } = await requireClient().auth.resetPasswordForEmail(email.trim());
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (supabase) await supabase.auth.signOut();
  useAppStore.getState().setAuth({ userId: null, email: null, mode: 'none' });
}

/** Deletes cloud account + data through a server-side function (needs the service role, never available to the client). */
export async function deleteCloudAccount(): Promise<void> {
  const client = requireClient();
  const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
  await client.auth.signOut();
}

export function continueAsGuest() {
  useAppStore.getState().setAuth({ userId: null, email: null, mode: 'guest' });
}

/** Restore a persisted session on app start and keep the store in step with auth events. */
export function initAuthListener(): () => void {
  if (!supabase) return () => {};
  supabase.auth.getSession().then(({ data }) => {
    const u = data.session?.user;
    const cur = useAppStore.getState().auth;
    if (u) useAppStore.getState().setAuth({ userId: u.id, email: u.email ?? null, mode: 'cloud' });
    else if (cur.mode === 'cloud') useAppStore.getState().setAuth({ userId: null, email: null, mode: 'none' });
  });
  const { data } = supabase.auth.onAuthStateChange((_e, session) => {
    const u = session?.user;
    const cur = useAppStore.getState().auth;
    if (u) useAppStore.getState().setAuth({ userId: u.id, email: u.email ?? null, mode: 'cloud' });
    else if (cur.mode === 'cloud') useAppStore.getState().setAuth({ userId: null, email: null, mode: 'none' });
  });
  return () => data.subscription.unsubscribe();
}
