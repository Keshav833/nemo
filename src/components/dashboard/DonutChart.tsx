// Animated donut chart drawn with react-native-svg arc paths (no chart lib).
// Each slice sweeps in with a staggered reanimated timing on mount.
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
import { colors } from '../../lib/theme';
import { formatINR } from '../../lib/money';
import type { CategorySlice } from '../../lib/use-dashboard';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ~10 colourblind-friendly-ish palette, cycled if there are more slices
const PALETTE = ['#12B886', '#3B82F6', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#F97316', '#84CC16', '#6366F1', '#64748B'];

const SIZE = 190;
const STROKE = 30;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const CX = SIZE / 2;
const CY = SIZE / 2;

// Point on the circle at `angle` radians measured clockwise from 12 o'clock
function point(angle: number) {
  return { x: CX + R * Math.sin(angle), y: CY - R * Math.cos(angle) };
}

// Pie-slice path from angle a1 to a2 (radians, clockwise from top)
function arcD(a1: number, a2: number): string {
  const p1 = point(a1);
  const p2 = point(a2);
  const largeArc = a2 - a1 > Math.PI ? 1 : 0;
  return `M ${CX} ${CY} L ${p1.x} ${p1.y} A ${R} ${R} 0 ${largeArc} 1 ${p2.x} ${p2.y} Z`;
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
    progress.value = withDelay(index * 120, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <AnimatedPath d="" animatedProps={anim} fill={color} />;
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
    <View style={styles.wrap}>
      <View>
        <Svg width={SIZE} height={SIZE}>
          {/* Track ring */}
          <Circle cx={CX} cy={CY} r={R} stroke={colors.border} strokeWidth={STROKE} fill="none" />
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
          <Text style={styles.centerAmount}>{formatINR(total)}</Text>
          <Text style={styles.centerLabel}>{estimated ? 'est. monthly' : 'this month'}</Text>
        </View>
      </View>

      {estimated ? (
        <Text style={styles.estimateNote}>Estimated from your setup — add real expenses to see actual spending.</Text>
      ) : null}

      {/* Legend */}
      <View style={{ marginTop: 12, alignSelf: 'stretch' }}>
        {chartSlices.map((s, i) => {
          const pct = total > 0 ? Math.round((s.amount / total) * 100) : 0;
          return (
            <View key={s.category} style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: PALETTE[i % PALETTE.length] }]} />
              <Text style={styles.legendLabel} numberOfLines={1}>
                {s.label}
              </Text>
              <Text style={styles.legendAmount}>{formatINR(s.amount)}</Text>
              <Text style={styles.legendPct}>{pct}%</Text>
            </View>
          );
        })}
      </View>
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
  wrap: { alignItems: 'center' },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerAmount: { fontSize: 20, fontWeight: '800', color: colors.text },
  centerLabel: { fontSize: 11, color: colors.muted, marginTop: 2 },
  estimateNote: { fontSize: 12, color: '#B45309', textAlign: 'center', marginTop: 10, paddingHorizontal: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  legendLabel: { flex: 1, fontSize: 13, color: colors.text },
  legendAmount: { fontSize: 13, fontWeight: '600', color: colors.text, marginRight: 10 },
  legendPct: { fontSize: 12, color: colors.muted, width: 38, textAlign: 'right' },
});
