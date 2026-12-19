// First-run dashboard card: shows once per user (AsyncStorage flag
// `nemo:firstRun:<userId>`) with a "first win" prompt and dismissible
// coach tips for the Money tab, Nemo chat and budgets.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Nemo } from './Nemo';
import { colors, fonts, radius, space } from '../lib/theme';

const TIPS = [
  { icon: 'wallet-outline' as const, text: 'Money tab — add your first expense, or upload a bank statement' },
  { icon: 'chatbubble-ellipses-outline' as const, text: 'Ask Nemo — tap the Nemo tab to chat about your money' },
  { icon: 'options-outline' as const, text: 'Budgets — set a monthly limit per category to stay on track' },
];

export function FirstRun({ userId }: { userId: string }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [dismissedTips, setDismissedTips] = useState<Set<number>>(new Set());

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(`nemo:firstRun:${userId}`)
      .then((v) => {
        if (alive && v !== '1') setVisible(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  async function dismissAll() {
    Haptics.selectionAsync();
    setVisible(false);
    await AsyncStorage.setItem(`nemo:firstRun:${userId}`, '1').catch(() => {});
  }

  if (!visible) return null;

  const tips = TIPS.filter((_, i) => !dismissedTips.has(i));

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Nemo size={64} mood="celebrating" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>Your first win</Text>
          <Text style={styles.sub}>Add your first expense, or upload a statement — I&apos;ll take it from there.</Text>
        </View>
      </View>

      {tips.length > 0 ? (
        <View style={styles.tips}>
          {tips.map((t) => {
            const idx = TIPS.indexOf(t);
            return (
              <View key={t.text} style={styles.tip}>
                <Ionicons name={t.icon} size={18} color={colors.primary} />
                <Text style={styles.tipText}>{t.text}</Text>
                <Pressable
                  hitSlop={8}
                  onPress={() => setDismissedTips((s) => new Set(s).add(idx))}
                  accessibilityLabel="Dismiss tip"
                >
                  <Ionicons name="close" size={16} color={colors.muted} />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/statement?mode=onboarding');
          }}
        >
          <Text style={styles.primaryText}>Upload a statement</Text>
        </Pressable>
        <Pressable onPress={dismissAll} style={{ alignItems: 'center', paddingVertical: space.xs }}>
          <Text style={styles.gotIt}>Got it</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontFamily: fonts.headline, fontSize: 17, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.mutedText },
  tips: { gap: space.sm },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.subtle,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  tipText: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text },
  actions: { gap: space.xs },
  primary: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: space.md,
    alignItems: 'center',
  },
  primaryText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 14 },
  gotIt: { fontFamily: fonts.label, fontSize: 14, color: colors.primaryText },
});
