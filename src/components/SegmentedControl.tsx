// Pill-style segmented control used to switch between Money tab sections.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius } from '../lib/theme';

export interface SegmentOption<K extends string> {
  key: K;
  label: string;
}

export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <View style={styles.row}>
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => {
              if (!active) {
                Haptics.selectionAsync();
                onChange(opt.key);
              }
            }}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
  },
  pill: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.pill },
  pillActive: { backgroundColor: colors.primary },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  labelActive: { color: '#fff' },
});
