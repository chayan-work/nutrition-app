import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';
import { Text } from './ui';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function ProgressRing({ value, size = 180, stroke = 14, color, children, label }: {
  value: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode; label?: string;
}) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, value));
  useEffect(() => { p.value = withTiming(clamped, { duration: 800 }); }, [clamped, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - p.value) }));
  const over = value > 1.0001;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.cardAlt} strokeWidth={stroke} fill="none" />
          <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={over ? colors.danger : (color ?? colors.primary)} strokeWidth={stroke} fill="none"
            strokeLinecap="round" strokeDasharray={`${c} ${c}`} animatedProps={props} />
        </G>
      </Svg>
      {children}
    </View>
  );
}

export interface Point { x: number; y: number | null; label?: string }

interface ChartBase { width: number; height?: number; color?: string }

const PAD = { l: 38, r: 10, t: 12, b: 24 };

function niceRange(values: number[], include?: number[]): [number, number] {
  const all = [...values, ...(include ?? [])];
  let lo = Math.min(...all), hi = Math.max(...all);
  if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
  if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
  const pad = (hi - lo) * 0.15;
  return [lo - pad, hi + pad];
}

export function LineChart({ width, height = 180, color, points, refLine, refLabel, secondary, decimals = 1 }: ChartBase & {
  points: Point[]; refLine?: number; refLabel?: string; secondary?: Point[]; decimals?: number;
}) {
  const { colors } = useTheme();
  const c = color ?? colors.primary;
  const valid = points.filter((p) => p.y != null) as { x: number; y: number; label?: string }[];
  if (valid.length < 2) return <View style={{ height: 60, justifyContent: 'center' }}><Text muted variant="caption">Add at least 2 data points to see a chart.</Text></View>;
  const sec = (secondary ?? []).filter((p) => p.y != null) as { x: number; y: number }[];
  const [lo, hi] = niceRange([...valid.map((p) => p.y), ...sec.map((p) => p.y)], refLine != null ? [refLine] : undefined);
  const xs = points.map((p) => p.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const W = width - PAD.l - PAD.r, H = height - PAD.t - PAD.b;
  const sx = (x: number) => PAD.l + (x1 === x0 ? W / 2 : ((x - x0) / (x1 - x0)) * W);
  const sy = (y: number) => PAD.t + (1 - (y - lo) / (hi - lo)) * H;
  const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];
  const labelIdx = [...new Set([0, Math.floor(points.length / 2), points.length - 1])];
  return (
    <Svg width={width} height={height} accessibilityLabel="Line chart">
      {ticks.map((t, i) => (
        <G key={i}>
          <Line x1={PAD.l} x2={width - PAD.r} y1={sy(t)} y2={sy(t)} stroke={colors.border} strokeWidth={1} />
          <SvgText x={PAD.l - 6} y={sy(t) + 4} fontSize={10} fill={colors.textFaint} textAnchor="end">{t.toFixed(decimals)}</SvgText>
        </G>
      ))}
      {refLine != null && (
        <G>
          <Line x1={PAD.l} x2={width - PAD.r} y1={sy(refLine)} y2={sy(refLine)} stroke={colors.warn} strokeWidth={1.5} strokeDasharray="5 4" />
          {refLabel && <SvgText x={width - PAD.r} y={sy(refLine) - 4} fontSize={10} fill={colors.warn} textAnchor="end">{refLabel}</SvgText>}
        </G>
      )}
      {sec.length > 1 && <Path d={path(sec)} stroke={c} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
      <Path d={path(valid)} stroke={sec.length > 1 ? colors.textFaint : c} strokeWidth={sec.length > 1 ? 1.5 : 3} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={sec.length > 1 ? 0.7 : 1} />
      {valid.length <= 31 && valid.map((p, i) => <Circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={sec.length > 1 ? 2.5 : 3.5} fill={sec.length > 1 ? colors.textFaint : c} />)}
      {labelIdx.map((i) => points[i]?.label && (
        <SvgText key={i} x={sx(points[i].x)} y={height - 6} fontSize={10} fill={colors.textFaint} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{points[i].label}</SvgText>
      ))}
    </Svg>
  );
}

export function BarChart({ width, height = 170, color, bars, target, unit = '' }: ChartBase & {
  bars: { label: string; value: number | null }[]; target?: number; unit?: string;
}) {
  const { colors } = useTheme();
  const c = color ?? colors.primary;
  const vals = bars.map((b) => b.value ?? 0);
  const max = Math.max(...vals, target ?? 0, 1) * 1.15;
  const W = width - PAD.l - PAD.r, H = height - PAD.t - PAD.b;
  const bw = Math.min(28, (W / bars.length) * 0.62);
  const sy = (v: number) => PAD.t + (1 - v / max) * H;
  const ticks = [0, max / 2, max];
  return (
    <Svg width={width} height={height} accessibilityLabel="Bar chart">
      {ticks.map((t, i) => (
        <G key={i}>
          <Line x1={PAD.l} x2={width - PAD.r} y1={sy(t)} y2={sy(t)} stroke={colors.border} strokeWidth={1} />
          <SvgText x={PAD.l - 6} y={sy(t) + 4} fontSize={10} fill={colors.textFaint} textAnchor="end">{Math.round(t)}{unit}</SvgText>
        </G>
      ))}
      {bars.map((b, i) => {
        const cx = PAD.l + (W / bars.length) * (i + 0.5);
        const v = b.value ?? 0;
        const over = target != null && v > target * 1.05;
        return (
          <G key={i}>
            {b.value != null && v > 0 && <Rect x={cx - bw / 2} y={sy(v)} width={bw} height={Math.max(2, H - (sy(v) - PAD.t))} rx={5} fill={over ? colors.warn : c} />}
            {bars.length <= 14 || i % Math.ceil(bars.length / 7) === 0 ? <SvgText x={cx} y={height - 6} fontSize={10} fill={colors.textFaint} textAnchor="middle">{b.label}</SvgText> : null}
          </G>
        );
      })}
      {target != null && <Line x1={PAD.l} x2={width - PAD.r} y1={sy(target)} y2={sy(target)} stroke={colors.warn} strokeWidth={1.5} strokeDasharray="5 4" />}
    </Svg>
  );
}
