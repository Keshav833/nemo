// Settings placeholder with working Log out.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../../lib/auth-context';
import { supabase } from '../../../lib/supabase';
import { colors, radius } from '../../../lib/theme';

export default function Settings() {
  const { session } = useAuth();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.email}>{session?.user.email ?? ''}</Text>

      {/* Placeholder rows — profile, notifications, privacy come later */}
      <View style={styles.card}>
        <Text style={styles.rowText}>Profile</Text>
        <Text style={styles.rowSub}>Coming soon</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.rowText}>Notifications</Text>
        <Text style={styles.rowSub}>Coming soon</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.rowText}>Privacy & data</Text>
        <Text style={styles.rowSub}>Coming soon</Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.logout, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          supabase.auth.signOut(); // root layout redirects to login automatically
        }}
      >
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 8 },
  email: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 10,
  },
  rowText: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  logout: {
    marginTop: 24,
    backgroundColor: colors.danger,
    borderRadius: radius.pill,
    paddingVertical: 15,
    alignItems: 'center',
  },
  logoutText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
