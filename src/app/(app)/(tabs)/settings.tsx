// Settings: gradient header (title + account email), icon rows with
// "Coming soon" pills, and a destructive-styled Log out button.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../../lib/auth-context';
import { supabase } from '../../../lib/supabase';
import { GradientBg } from '../../../components/Gradient';
import { colors, fonts, radius, space } from '../../../lib/theme';

const ROWS: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: 'person-outline', label: 'Profile' },
  { icon: 'notifications-outline', label: 'Notifications' },
  { icon: 'shield-checkmark-outline', label: 'Privacy & data' },
];

export default function Settings() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      {/* Gradient header */}
      <View style={styles.header}>
        <GradientBg glowPosition="top-right" />
        <View style={[styles.headerInner, { paddingTop: insets.top + space.lg }]}>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.email}>{session?.user.email ?? ''}</Text>
        </View>
      </View>

      {/* Rounded-top sheet */}
      <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetContent}>
        <View style={{ gap: space.sm }}>
          {ROWS.map((row) => (
            <View key={row.label} style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.iconWrap}>
                  <Ionicons name={row.icon} size={20} color={colors.subtleText} />
                </View>
                <Text style={styles.rowLabel}>{row.label}</Text>
              </View>
              <View style={styles.comingSoon}>
                <Text style={styles.comingSoonText}>Coming soon</Text>
              </View>
            </View>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [styles.logout, pressed && { opacity: 0.85 }]}
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            supabase.auth.signOut(); // root layout redirects to login automatically
          }}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.dangerContainerText} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { overflow: 'hidden', paddingBottom: space.xl },
  headerInner: {
    paddingHorizontal: space.margin,
    gap: space.xs,
  },
  title: { fontFamily: fonts.headline, fontSize: 24, lineHeight: 30, color: colors.card },
  email: { fontFamily: fonts.body, fontSize: 15, color: colors.primaryContainer },
  sheet: {
    flex: 1,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    marginTop: -space.lg,
  },
  sheetContent: {
    paddingHorizontal: space.margin,
    paddingTop: space.lg,
    paddingBottom: 120,
    gap: space.section,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  comingSoon: {
    backgroundColor: colors.subtle,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  comingSoonText: { fontFamily: fonts.label, fontSize: 12, color: colors.subtleText },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: colors.dangerContainer,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.pill,
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
  },
  logoutText: { fontFamily: fonts.label, fontSize: 15, color: colors.dangerContainerText },
});
