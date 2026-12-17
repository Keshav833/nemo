// ‹ December 2026 › month stepper. Rendered inside the Money tab's gradient
// header as a translucent white pill (Stitch style).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { addMonths, monthLabel } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';

export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const step = (delta: number) => {
    Haptics.selectionAsync();
    onChange(addMonths(month, delta));
  };
  return (
    <View style={styles.row}>
      <Pressable style={styles.btn} onPress={() => step(-1)} hitSlop={8}>
        <Ionicons name="chevron-back" size={20} color={colors.card} />
      </Pressable>
      <Text style={styles.label}>{monthLabel(month)}</Text>
      <Pressable style={styles.btn} onPress={() => step(1)} hitSlop={8}>
        <Ionicons name="chevron-forward" size={20} color={colors.card} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  btn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.card },
});
