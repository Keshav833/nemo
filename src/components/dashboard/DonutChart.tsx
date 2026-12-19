// Animated donut chart drawn with react-native-svg arc paths (no chart lib).
// Each slice sweeps in with a staggered reanimated timing on mount.
// Layout follows Stitch: donut on the left, compact legend rows on the right.
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts, space } from '../../lib/theme';
import { formatINR } from '../../lib/money';
import type { CategorySlice } from '../../lib/use-dashboard';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Stitch palette, cycled if there are more slices
const PALETTE = ['#12B886', '#0B8F69', '#0F1B2D', '#D97707', '#E5484D', '#6C778D'];

const SIZE = 128;
const STROKE = 16;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const CX = SIZE / 2;
const CY = SIZE / 2;

// Point on the circle at `angle` radians measured clockwise from 12 o'clock
function point(angle: number) {
  'worklet';
  return { x: CX + R * Math.sin(angle), y: CY - R * Math.cos(angle) };
}

// Open arc path from angle a1 to a2 (radians, clockwise from top).
// Rendered as a stroke so slices form a ring with round caps, not a pie.
function arcD(a1: number, a2: number): string {
  'worklet';
  const p1 = point(a1);
  const p2 = point(a2);
  const largeArc = a2 - a1 > Math.PI ? 1 : 0;
  return `M ${p1.x} ${p1.y} A ${R} ${R} 0 ${largeArc} 1 ${p2.x} ${p2.y}`;
}

function DonutSegment({
  index,
  a1,
  sweep,
  color,
}: {
  index: number;
  a1: number; // start angle (radians)
  sweep: number; // slice angle (radians)
  color: string;
}) {
  const progress = useSharedValue(0);
  const anim = useAnimatedProps(() => {
    const end = a1 + sweep * progress.value;
    // At progress 0 the slice has zero sweep -> invisible
    return { d: progress.value === 0 ? 'M 0 0' : arcD(a1, end) };
  });

  // Kick off the staggered sweep once on mount
  useEffect(() => {
    progress.value = withDelay(index * 90, withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AnimatedPath
      d=""
      animatedProps={anim}
      stroke={color}
      strokeWidth={STROKE}
      strokeLinecap="round"
      fill="none"
    />
  );
}

export function DonutChart({ slices, total, estimated }: { slices: CategorySlice[]; total: number; estimated: boolean }) {
  // Cap at 6 slices + "Others" so the legend stays readable
  const top = slices.slice(0, 6);
  const rest = slices.slice(6);
  const chartSlices = useMemo(() => {
    const out = top.map((s) => ({ ...s }));
    if (rest.length > 0) {
      out.push({ category: 'others', label: 'Others', amount: rest.reduce((a, s) => a + s.amount, 0) });
    }
    return out;
  }, [slices]);

  // Pre-compute start angle + sweep for each slice
  const segments = useMemo(() => {
    let acc = 0;
    const full = Math.PI * 2;
    return chartSlices.map((s, i) => {
      const sweep = total > 0 ? (s.amount / total) * full : 0;
      const seg = { index: i, a1: acc, sweep, color: PALETTE[i % PALETTE.length], slice: s };
      acc += sweep;
      return seg;
    });
  }, [chartSlices, total]);

  const single = segments.length === 1 && total > 0;

  return (
    <View>
      <View style={styles.row}>
        <View>
          <Svg width={SIZE} height={SIZE}>
            {/* Track ring */}
            <Circle cx={CX} cy={CY} r={R} stroke={colors.subtle} strokeWidth={STROKE} fill="none" />
            {single ? (
              // A full-circle slice can't be an arc (start == end), use a ring instead
              <DonutRingSegment index={0} color={segments[0].color} />
            ) : (
              segments.map((seg) => (
                <DonutSegment key={seg.slice.category} index={seg.index} a1={seg.a1} sweep={seg.sweep} color={seg.color} />
              ))
            )}
          </Svg>
          {/* Center label */}
          <View style={styles.center} pointerEvents="none">
            <Text style={styles.centerLabel}>Total</Text>
            <Text style={styles.centerAmount}>{formatINR(total)}</Text>
          </View>
        </View>

        {/* Compact legend: dot + name ... ₹X · Y% */}
        <View style={styles.legend}>
          {chartSlices.map((s, i) => {
            const pct = total > 0 ? Math.round((s.amount / total) * 100) : 0;
            return (
              <View key={s.category} style={styles.legendRow}>
                <View style={styles.legendLeft}>
                  <View style={[styles.dot, { backgroundColor: PALETTE[i % PALETTE.length] }]} />
                  <Text style={styles.legendLabel} numberOfLines={1}>
                    {s.label}
                  </Text>
                </View>
                <Text style={styles.legendRight} numberOfLines={1}>
                  {formatINR(s.amount)} · {pct}%
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {estimated ? (
        <Text style={styles.estimateNote}>Estimated from your setup — add real expenses to see actual spending.</Text>
      ) : null}
    </View>
  );
}

// Full-ring variant for the single-category case (animated via strokeDashoffset)
function DonutRingSegment({ index, color }: { index: number; color: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(index * 120, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const anim = useAnimatedProps(() => ({
    strokeDasharray: `${C * progress.value} ${C}`,
    strokeDashoffset: C * 0.25, // start at 12 o'clock
  }));
  return (
    <AnimatedCircle
      cx={CX}
      cy={CY}
      r={R}
      stroke={color}
      strokeWidth={STROKE}
      fill="none"
      strokeLinecap="butt"
      animatedProps={anim}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: { fontFamily: fonts.label, fontSize: 11, color: colors.mutedText },
  centerAmount: { fontFamily: fonts.title, fontSize: 15, color: colors.text, marginTop: 1 },
  legend: { flex: 1, gap: space.xs },
  legendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  legendLeft: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.text, flexShrink: 1 },
  legendRight: { fontFamily: fonts.label, fontSize: 11, color: colors.mutedText, flexShrink: 0 },
  estimateNote: { fontFamily: fonts.body, fontSize: 12, color: colors.warningText, marginTop: space.md },
});
