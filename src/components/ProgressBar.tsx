// Thin progress bar. Colour follows budget rules:
// green under 80%, amber at 80-99%, red at 100%+.
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../lib/theme';

export function ProgressBar({ ratio, height = 8, color }: { ratio: number; height?: number; color?: string }) {
  const pct = Math.min(ratio, 1);
  const fill = color ?? (ratio >= 1 ? colors.danger : ratio >= 0.8 ? colors.warning : colors.primary);
  return (
    <View style={[styles.track, { height, borderRadius: radius.pill }]}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: fill, borderRadius: radius.pill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.subtle, overflow: 'hidden' },
  fill: {},
});
