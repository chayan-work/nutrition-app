import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { Banner, Button, ChipRow, Chip, Row, StackScreen, Text } from '@/components/ui';
import { RECIPE_BY_ID, recipeNutrition } from '@/data/recipes';
import { askAssistant } from '@/services/assistant';
import { isCloudConfigured } from '@/services/supabase';
import { useDay, useTodayKey } from '@/hooks/useNutrition';
import { useAppStore, type ChatMessage } from '@/store/useAppStore';
import { radius, useTheme } from '@/theme';

const SUGGESTIONS = [
  'What should I eat for dinner?',
  'I have 500 calories remaining. Suggest a meal.',
  'How can I reach my protein target?',
  'Suggest a recipe using eggs and cucumber',
  'Is my current diet balanced?',
  'Suggest a weekly Indian meal plan',
  'How can I reduce calories without feeling hungry?',
];

export default function Assistant() {
  const { colors } = useTheme();
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const chat = useAppStore((s) => s.chat);
  const addChat = useAppStore((s) => s.addChat);
  const clearChat = useAppStore((s) => s.clearChat);
  const day = useDay(useTodayKey());
  const [text, setText] = useState('');
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const ask = useMutation({
    mutationFn: (q: string) =>
      askAssistant(chat.map((m) => ({ role: m.role, text: m.text })), q, {
        profile, targets, consumed: day.consumed, loggedToday: day.dayLogs.map((l) => l.name), hour: new Date().getHours(),
      }),
    onSuccess: (a) => addChat({ role: 'assistant', text: a.note ? `${a.text}\n\n(${a.note})` : a.text, source: a.source, recipeIds: a.recipeIds }),
    onError: () => addChat({ role: 'assistant', text: 'Sorry, something went wrong answering that. Please try again.', source: 'local' }),
  });

  const send = (q: string) => {
    const t = q.trim();
    if (!t || ask.isPending) return;
    addChat({ role: 'user', text: t });
    setText('');
    ask.mutate(t);
  };

  return (
    <StackScreen title="Nutrition assistant" scroll={false}
      right={chat.length ? <Button small variant="ghost" title="Clear" onPress={clearChat} /> : undefined}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef} data={chat} keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 6 }}>
              <Banner tone="info" icon={isCloudConfigured ? 'sparkles' : 'information-circle'}>
                {isCloudConfigured
                  ? 'Answers use your targets, today’s log and diet preferences. General guidance, not medical advice.'
                  : 'Running in local mode: answers come from built-in rules using your real data (targets, today’s log, allergies). Connect the AI backend for open-ended chat (see README). Not medical advice.'}
              </Banner>
              {chat.length === 0 && <Text muted>Try one of these:</Text>}
              {chat.length === 0 && SUGGESTIONS.map((s) => (
                <Pressable key={s} accessibilityRole="button" onPress={() => send(s)} style={{ padding: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
                  <Text style={{ fontWeight: '600' }}>{s}</Text>
                </Pressable>
              ))}
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.role === 'user';
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
                <View style={{ backgroundColor: mine ? colors.primary : colors.card, padding: 12, borderRadius: 18, borderBottomRightRadius: mine ? 4 : 18, borderBottomLeftRadius: mine ? 18 : 4 }}>
                  <Text color={mine ? colors.onPrimary : colors.text} selectable>{item.text}</Text>
                </View>
                {!mine && item.recipeIds && item.recipeIds.length > 0 && (
                  <View style={{ marginTop: 6, gap: 6 }}>
                    {item.recipeIds.map((id) => {
                      const r = RECIPE_BY_ID[id];
                      return r ? (
                        <Pressable key={id} accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id } })}
                          style={{ padding: 10, borderRadius: radius.md, backgroundColor: colors.primarySoft }}>
                          <Text variant="caption" color={colors.primaryDark} style={{ fontWeight: '700' }}>{r.emoji} {r.name} · {Math.round(recipeNutrition(r).perServing.calories)} kcal →</Text>
                        </Pressable>
                      ) : null;
                    })}
                  </View>
                )}
                {!mine && item.source && <Text variant="caption" muted style={{ marginTop: 2, fontSize: 11 }}>{item.source === 'cloud' ? 'AI assistant' : 'Built-in rules'}</Text>}
              </View>
            );
          }}
          ListFooterComponent={ask.isPending ? <Text muted accessibilityLiveRegion="polite">Thinking…</Text> : undefined}
        />
        {chat.length > 0 && !ask.isPending && (
          <View style={{ paddingHorizontal: 16 }}><ChipRow>{SUGGESTIONS.slice(0, 4).map((s) => <Chip key={s} label={s.length > 30 ? s.slice(0, 28) + '…' : s} onPress={() => send(s)} />)}</ChipRow></View>
        )}
        <Row style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg }}>
          <TextInput value={text} onChangeText={setText} placeholder="Ask about meals, protein, calories…" placeholderTextColor={colors.textFaint} accessibilityLabel="Message"
            onSubmitEditing={() => send(text)} returnKeyType="send" multiline={false} maxLength={500}
            style={{ flex: 1, backgroundColor: colors.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: colors.text, borderWidth: 1, borderColor: colors.border }} />
          <Button title="Send" onPress={() => send(text)} disabled={!text.trim() || ask.isPending} small />
        </Row>
      </KeyboardAvoidingView>
    </StackScreen>
  );
}
