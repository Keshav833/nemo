import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Nemo } from '../../../components/Nemo';
import { GradientBg } from '../../../components/Gradient';
import { colors, fonts, radius, space } from '../../../lib/theme';

// Chat placeholder — the Claude-powered chat screen comes later.
export default function NemoChat() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      {/* Gradient hero with Nemo in a frosted ring */}
      <View style={styles.hero}>
        <GradientBg glowPosition="top-right" />
        <View style={[styles.heroInner, { paddingTop: insets.top + space.lg }]}>
          <Nemo size={150} mood="happy" />
          <View style={styles.heroText}>
            <Text style={styles.title}>Hi, I'm Nemo!</Text>
            <Text style={styles.subtitle}>
              Ask me anything about your spending, budgets, or how fast you can reach your savings goals.
            </Text>
          </View>
        </View>
      </View>

      {/* Rounded-top sheet with the coming-soon pill */}
      <View style={styles.sheet}>
        <View style={styles.pill}>
          <Ionicons name="sparkles" size={17} color={colors.primaryTintText} />
          <Text style={styles.pillText}>Chat coming soon</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: {
    overflow: 'hidden',
    paddingBottom: space.xl + space.lg,
  },
  heroInner: {
    paddingHorizontal: space.margin,
    alignItems: 'center',
    gap: space.lg,
  },
  heroText: { alignItems: 'center', gap: space.sm, maxWidth: 300 },
  title: { fontFamily: fonts.headline, fontSize: 24, lineHeight: 30, color: colors.card, textAlign: 'center' },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.primaryContainer,
    textAlign: 'center',
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    marginTop: -space.lg,
    paddingHorizontal: space.margin,
    paddingTop: space.xl,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  pillText: { fontFamily: fonts.label, fontSize: 15, color: colors.primaryTintText },
});
