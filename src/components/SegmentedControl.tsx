// Pill-style segmented control used to switch between Money tab sections.
// `dark` variant sits on the gradient header (translucent track, white active pill).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radius, space } from '../lib/theme';

export interface SegmentOption<K extends string> {
  key: K;
  label: string;
}

export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
  dark = false,
}: {
  options: SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  dark?: boolean;
}) {
  return (
    <View style={[styles.row, dark && styles.rowDark]}>
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            style={[
              styles.pill,
              dark ? (active ? styles.pillActiveDark : styles.pillDark) : active && styles.pillActive,
            ]}
            onPress={() => {
              if (!active) {
                Haptics.selectionAsync();
                onChange(opt.key);
              }
            }}
          >
            <Text
              style={[
                styles.label,
                dark ? (active ? styles.labelActiveDark : styles.labelDark) : active && styles.labelActive,
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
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
    padding: space.xs,
  },
  rowDark: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderColor: 'rgba(255,255,255,0.15)',
  },
  pill: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: radius.pill },
  pillActive: { backgroundColor: colors.primary },
  pillDark: {},
  pillActiveDark: { backgroundColor: colors.card },
  label: {
    fontFamily: fonts.label,
    fontSize: 12,
    color: colors.mutedText,
  },
  labelActive: { color: colors.onPrimary },
  labelDark: { color: colors.card },
  labelActiveDark: { color: colors.text },
});
