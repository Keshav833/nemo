// Small shared pieces for the dashboard: section titles, data-source tags,
// pulsing skeletons, and an animated count-up number.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radius } from '../../lib/theme';
import { formatINR } from '../../lib/money';

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

// Little pill labelling where a number came from: Actual / Estimated / Calculated
export function SourceTag({ kind }: { kind: 'actual' | 'estimated' | 'calculated' }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{kind === 'calculated' ? 'Calculated' : kind === 'estimated' ? 'Estimated' : 'Actual'}</Text>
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
  style,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  style?: StyleProp<TextStyle>;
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

  return <Text style={[styles.countUp, style]}>{format(display)}</Text>;
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: fonts.title,
    fontSize: 17,
    lineHeight: 22,
    color: colors.text,
    marginBottom: 12,
    marginTop: 20,
  },
  tag: {
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: 'rgba(15,27,45,0.55)',
    alignSelf: 'flex-start',
  },
  tagText: { fontFamily: fonts.label, fontSize: 11, color: colors.card },
  countUp: { fontFamily: fonts.headline, fontSize: 20, color: colors.text },
});
