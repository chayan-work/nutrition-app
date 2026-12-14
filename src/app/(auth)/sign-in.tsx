import { zodResolver } from '@hookform/resolvers/zod';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { Banner, Button, Field, Screen, Text } from '@/components/ui';
import { continueAsGuest, credentialsSchema, resetPassword, signIn, signUp, type Credentials } from '@/services/auth';
import { isCloudConfigured } from '@/services/supabase';
import { useTheme } from '@/theme';

export default function SignIn() {
  const { colors } = useTheme();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'danger' | 'ok'; text: string } | null>(null);
  const { control, handleSubmit, getValues, trigger, formState: { errors } } = useForm<Credentials>({
    resolver: zodResolver(credentialsSchema), defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (v) => {
    setBusy(true); setMsg(null);
    try {
      if (mode === 'up') {
        const r = await signUp(v);
        if (r.needsConfirmation) setMsg({ tone: 'ok', text: 'Check your email to confirm your account, then sign in.' });
      } else await signIn(v);
    } catch (e) {
      setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Something went wrong' });
    } finally { setBusy(false); }
  });

  const forgot = async () => {
    if (!(await trigger('email'))) return;
    try { await resetPassword(getValues('email')); setMsg({ tone: 'ok', text: 'Password reset email sent.' }); }
    catch (e) { setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Could not send reset email' }); }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: 32, marginBottom: 28 }}>
        <View style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 38 }}>🥗</Text>
        </View>
        <Text variant="display" style={{ marginTop: 16 }}>NutriTrack</Text>
        <Text muted style={{ textAlign: 'center', marginTop: 6 }}>Track calories and protein with real Indian food data. Lose fat, keep muscle.</Text>
      </View>

      {!isCloudConfigured && (
        <View style={{ marginBottom: 16 }}>
          <Banner tone="info">Cloud sync isn’t configured in this build, so your data stays on this device. You can add Supabase keys later (see README) to enable accounts and backup.</Banner>
        </View>
      )}

      {isCloudConfigured && (
        <>
          <Controller control={control} name="email" render={({ field }) => (
            <Field label="Email" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={errors.email?.message} placeholder="you@example.com" />
          )} />
          <Controller control={control} name="password" render={({ field }) => (
            <Field label="Password" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} secureTextEntry autoComplete={mode === 'up' ? 'new-password' : 'current-password'} error={errors.password?.message} placeholder="At least 8 characters" />
          )} />
          {msg && <View style={{ marginBottom: 12 }}><Banner tone={msg.tone}>{msg.text}</Banner></View>}
          <Button title={mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Button title={mode === 'in' ? 'Create an account' : 'I already have an account'} variant="ghost" small onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null); }} />
            {mode === 'in' && <Button title="Forgot password?" variant="ghost" small onPress={forgot} />}
          </View>
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 16 }} />
        </>
      )}
      <Button title={isCloudConfigured ? 'Continue without an account' : 'Get started'} variant={isCloudConfigured ? 'secondary' : 'primary'} onPress={continueAsGuest} />
      {isCloudConfigured && <Text variant="caption" muted style={{ textAlign: 'center', marginTop: 8 }}>Guest data stays on this device only.</Text>}
    </Screen>
  );
}
