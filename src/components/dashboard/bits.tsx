// Small shared pieces for the dashboard: section titles, data-source tags,
// pulsing skeletons, and an animated count-up number.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius } from '../../lib/theme';
import { formatINR } from '../../lib/money';

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

// Little pill labelling where a number came from: Actual / Estimated / Calculated
export function SourceTag({ kind }: { kind: 'actual' | 'estimated' | 'calculated' }) {
  const meta = {
    actual: { label: 'Actual', bg: '#E7F6EF', fg: colors.primaryDark },
    estimated: { label: 'Estimated', bg: '#FFF4E0', fg: '#B45309' },
    calculated: { label: 'Calculated', bg: '#E8F0FE', fg: '#1D4ED8' },
  }[kind];
  return (
    <View style={[styles.tag, { backgroundColor: meta.bg }]}>
      <Text style={[styles.tagText, { color: meta.fg }]}>{meta.label}</Text>
    </View>
  );
}

// Pulsing grey box used for the skeleton loading state
export function Skeleton({ width = '100%', height = 16, style }: { width?: number | `${number}%`; height?: number; style?: object }) {
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, []);
  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width: width as never, height, borderRadius: radius.md, backgroundColor: colors.border }, anim, style]} />;
}

// Number that counts up from 0 to `value` when it mounts or changes.
export function CountUp({
  value,
  format = (n: number) => formatINR(Math.round(n)),
  duration = 700,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const start = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
      setDisplay(value * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, duration]);

  return <Text style={styles.countUp}>{format(display)}</Text>;
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 10, marginTop: 20 },
  tag: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  tagText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  countUp: { fontSize: 20, fontWeight: '800', color: colors.text },
});
