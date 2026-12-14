import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect } from 'react';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, shadow, spacing, useTheme } from '@/theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'caption' | 'label';
const TYPE: Record<Variant, TextStyle> = {
  display: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  heading: { fontSize: 17, fontWeight: '700' },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 21 },
  caption: { fontSize: 12.5, fontWeight: '500' },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
};

export function Text({ variant = 'body', muted, color, style, ...rest }: React.ComponentProps<typeof RNText> & { variant?: Variant; muted?: boolean; color?: string }) {
  const { colors } = useTheme();
  return <RNText {...rest} style={[TYPE[variant], { color: color ?? (muted ? colors.textMuted : colors.text) }, style]} />;
}

export function Screen({ children, scroll = true, padded = true, style, bottomPad = 24 }: {
  children: React.ReactNode; scroll?: boolean; padded?: boolean; style?: StyleProp<ViewStyle>; bottomPad?: number;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: insets.top + 8, paddingHorizontal: padded ? spacing.lg : 0 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: colors.bg }, pad, style]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[pad, { paddingBottom: bottomPad }, style]}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

/** Screen for pushed (non-tab) routes: has a back header. */
export function StackScreen({ children, title, right, scroll = true }: { children: React.ReactNode; title: string; right?: React.ReactNode; scroll?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border }]}>
        <IconButton icon="chevron-back" label="Go back" onPress={() => require('expo-router').router.back()} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>{title}</Text>
        <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : <View style={{ flex: 1 }}>{children}</View>}
    </View>
  );
}

export function Card({ children, style, onPress, delay }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; delay?: number }) {
  const { colors, isDark } = useTheme();
  const base = [{ backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, borderColor: isDark ? colors.border : 'transparent', borderWidth: isDark ? StyleSheet.hairlineWidth : 0 }, shadow(colors, isDark), style];
  const body = onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>{children}</Pressable>
  ) : <View style={base}>{children}</View>;
  return delay != null ? <Animated.View entering={FadeInDown.delay(delay).duration(350)}>{body}</Animated.View> : body;
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, small, style }: {
  title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const bg = { primary: colors.primary, secondary: colors.primarySoft, ghost: 'transparent', danger: colors.dangerSoft }[variant];
  const fg = { primary: colors.onPrimary, secondary: colors.primaryDark, ghost: colors.textMuted, danger: colors.danger }[variant];
  const off = disabled || loading;
  return (
    <Animated.View style={[anim, style]}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!loading }}
        disabled={off}
        onPressIn={() => { scale.value = withSpring(0.97, { duration: 120 }); }}
        onPressOut={() => { scale.value = withSpring(1, { duration: 160 }); }}
        onPress={() => { if (Platform.OS !== 'web') void Haptics.selectionAsync(); onPress(); }}
        style={[styles.btn, small && { paddingVertical: 8, paddingHorizontal: 14 }, { backgroundColor: bg, opacity: off ? 0.5 : 1 }]}
      >
        {loading ? <ActivityIndicator color={fg} /> : (
          <>
            {icon && <Ionicons name={icon} size={small ? 16 : 18} color={fg} style={{ marginRight: 6 }} />}
            <Text variant="heading" color={fg} style={{ fontSize: small ? 14 : 16 }}>{title}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function IconButton({ icon, onPress, label, color, size = 22, filled }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; color?: string; size?: number; filled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress}
      style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? colors.primarySoft : 'transparent', opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, emoji, danger }: { label: string; selected?: boolean; onPress?: () => void; emoji?: string; danger?: boolean }) {
  const { colors } = useTheme();
  const bg = selected ? (danger ? colors.danger : colors.primary) : colors.card;
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={[styles.chip, { backgroundColor: bg, borderColor: selected ? 'transparent' : colors.border }]}>
      <Text variant="caption" color={fg} style={{ fontWeight: '600', fontSize: 14 }}>{emoji ? `${emoji} ` : ''}{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children, wrap = false }: { children: React.ReactNode; wrap?: boolean }) {
  if (wrap) return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>{children}</ScrollView>;
}

export function ProgressBar({ value, color, height = 8, label }: { value: number; color?: string; height?: number; label?: string }) {
  const { colors } = useTheme();
  const w = useSharedValue(0);
  const pct = Math.max(0, Math.min(1, value));
  useEffect(() => { w.value = withTiming(pct, { duration: 600 }); }, [pct, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height, borderRadius: height, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: value > 1.0001 ? colors.danger : (color ?? colors.primary) }, style]} />
    </View>
  );
}

export function Field({ label, error, hint, right, ...props }: TextInputProps & { label?: string; error?: string; hint?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && <Text variant="caption" muted style={{ marginBottom: 6, fontWeight: '600' }}>{label}</Text>}
      <View style={[styles.input, { backgroundColor: colors.card, borderColor: error ? colors.danger : colors.border }]}>
        <TextInput
          placeholderTextColor={colors.textFaint} accessibilityLabel={label}
          {...props}
          style={[{ flex: 1, fontSize: 16, color: colors.text, paddingVertical: Platform.OS === 'ios' ? 12 : 8 }, props.style]}
        />
        {right}
      </View>
      {error ? <Text variant="caption" color={colors.danger} style={{ marginTop: 4 }}>{error}</Text> : hint ? <Text variant="caption" muted style={{ marginTop: 4 }}>{hint}</Text> : null}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.md }}>
      <Text variant="heading">{title}</Text>
      {action && <Pressable onPress={onAction} accessibilityRole="button"><Text variant="caption" color={colors.primary} style={{ fontWeight: '700', fontSize: 14 }}>{action}</Text></Pressable>}
    </View>
  );
}

export function EmptyState({ emoji, title, body, action, onAction }: { emoji: string; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', padding: spacing.xl, gap: 6 }}>
      <Text style={{ fontSize: 42 }}>{emoji}</Text>
      <Text variant="heading" style={{ textAlign: 'center' }}>{title}</Text>
      {body && <Text muted style={{ textAlign: 'center' }}>{body}</Text>}
      {action && onAction && <Button title={action} onPress={onAction} small variant="secondary" style={{ marginTop: 8 }} />}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: colors.dangerSoft }]} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={20} color={colors.danger} />
      <Text style={{ flex: 1 }} color={colors.danger}>{message}</Text>
      {onRetry && <Button title="Retry" onPress={onRetry} variant="ghost" small />}
    </View>
  );
}

export function Banner({ tone, children, icon }: { tone: 'info' | 'warn' | 'danger' | 'ok'; children: React.ReactNode; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  const map = { info: [colors.primarySoft, colors.primaryDark], warn: [colors.warnSoft, colors.warn], danger: [colors.dangerSoft, colors.danger], ok: [colors.primarySoft, colors.primaryDark] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Ionicons name={icon ?? (tone === 'info' || tone === 'ok' ? 'information-circle' : 'warning')} size={20} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text variant="caption" color={fg} style={{ fontSize: 13.5, lineHeight: 19 }}>{children}</Text> : children}</View>
    </View>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();
  return <View style={{ padding: 40, alignItems: 'center' }} accessibilityLabel={label}><ActivityIndicator color={colors.primary} /></View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.sm }} />;
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: radius.pill, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
            style={{ flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center', backgroundColor: on ? colors.card : 'transparent' }}>
            <Text variant="caption" color={on ? colors.text : colors.textMuted} style={{ fontWeight: '700', fontSize: 13.5 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 9999, format }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; format?: (v: number) => string }) {
  const { colors } = useTheme();
  const btn = (icon: 'remove' | 'add', next: number, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onChange(Math.min(max, Math.max(min, Math.round(next * 100) / 100)))}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={20} color={colors.primaryDark} />
    </Pressable>
  );
  return (
    <Row style={{ gap: 14 }}>
      {btn('remove', value - step, 'Decrease')}
      <Text variant="heading" style={{ minWidth: 56, textAlign: 'center' }}>{format ? format(value) : value}</Text>
      {btn('add', value + step, 'Increase')}
    </Row>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 20, borderRadius: radius.pill, minHeight: 46 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1 },
  input: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 14 },
  banner: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, alignItems: 'flex-start' },
});
