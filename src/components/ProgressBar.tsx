// Thin progress bar. Colour follows budget rules:
// green under 80%, amber at 80-99%, red at 100%+.
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../lib/theme';

const AMBER = '#F59E0B';

export function ProgressBar({ ratio, height = 8 }: { ratio: number; height?: number }) {
  const pct = Math.min(ratio, 1);
  const color = ratio >= 1 ? colors.danger : ratio >= 0.8 ? AMBER : colors.primary;
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color, borderRadius: height / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.border, overflow: 'hidden', flex: 1 },
  fill: {},
});
