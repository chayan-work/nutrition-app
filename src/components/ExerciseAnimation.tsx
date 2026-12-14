import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { frameShapes, VIEWBOX, type Shape } from '@/core/figure';
import { ANIMATIONS } from '@/data/animations';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { useNow } from '@/hooks/useFitness';
import { radius, useTheme } from '@/theme';
import { Text } from './ui';

/**
 * Looping stick-figure demonstration of an exercise (an original vector animation, not a recorded video).
 * Tap to pause/resume. Starts paused when the device has "reduce motion" enabled.
 */
export function ExerciseAnimation({ exerciseId, weightKg, height = 190, label = true }: { exerciseId: string; weightKg?: number; height?: number; label?: boolean }) {
  const { colors } = useTheme();
  const anim = ANIMATIONS[exerciseId];
  const [playing, setPlaying] = useState(true);
  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (r) setPlaying(false); }).catch(() => undefined); }, []);
  const now = useNow(33, playing && !!anim);
  const [frozen, setFrozen] = useState(0);
  useEffect(() => { if (playing) setFrozen(0); }, [playing]);
  const ex = EXERCISE_BY_ID[exerciseId];

  // phase 0..1. When paused, show the "working" pose rather than the start pose.
  const phase = anim ? (playing ? ((now / 1000) / anim.seconds) % 1 : frozen === 0 ? 0.5 : frozen) : 0;
  const shapes = useMemo(() => (anim ? frameShapes(anim, phase) : []), [anim, phase]);
  if (!anim) return null;

  const paint = (role: Shape['role']): string => ({
    far: colors.primary, body: colors.textMuted, near: colors.primary, head: colors.textMuted, floor: colors.border, db: colors.text, prop: colors.textFaint, joint: colors.card,
  } as Record<string, string>)[role];

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${ex?.name ?? 'Exercise'} animated demonstration. ${playing ? 'Tap to pause' : 'Tap to play'}`} onPress={() => setPlaying((p) => !p)}
      style={{ borderRadius: radius.lg, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`} preserveAspectRatio="xMidYMid meet">
          {shapes.map((s, i) => {
            if (s.t === 'line') return <Line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={paint(s.role)} strokeOpacity={s.role === 'far' ? 0.4 : 1} strokeWidth={s.w} strokeLinecap="round" />;
            if (s.t === 'circle') return <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={paint(s.role)} />;
            return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={2} fill={s.role === 'db' ? colors.text : 'none'} stroke={colors.textFaint} strokeWidth={s.role === 'db' ? 0 : 2} />;
          })}
        </Svg>
      </View>
      {label && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 }}>
          <Text variant="caption" muted style={{ fontSize: 11.5 }}>Animated guide · tap to {playing ? 'pause' : 'play'}</Text>
          {anim.dumbbell && weightKg ? <Text variant="caption" muted style={{ fontSize: 11.5 }}>{weightKg} kg{ex?.oneDumbbell ? '' : ' each'}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}
