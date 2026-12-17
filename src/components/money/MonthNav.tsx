// ‹ December 2026 › month stepper shared by Expenses and Budgets.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { addMonths, monthLabel } from '../../lib/money';
import { colors } from '../../lib/theme';

export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const step = (delta: number) => {
    Haptics.selectionAsync();
    onChange(addMonths(month, delta));
  };
  return (
    <View style={styles.row}>
      <Pressable style={styles.btn} onPress={() => step(-1)} hitSlop={8}>
        <Ionicons name="chevron-back" size={20} color={colors.text} />
      </Pressable>
      <Text style={styles.label}>{monthLabel(month)}</Text>
      <Pressable style={styles.btn} onPress={() => step(1)} hitSlop={8}>
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  btn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 16, fontWeight: '700', color: colors.text },
});
