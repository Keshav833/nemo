import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Nemo } from '../components/Nemo';
import { colors, radius } from '../lib/theme';

export default function Splash() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Animated.View entering={FadeInDown.duration(700)}>
          <Nemo size={190} mood="happy" />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(250).duration(700)} style={styles.title}>
          Hi, I'm Nemo
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(450).duration(700)} style={styles.subtitle}>
          Your personal finance companion. I help you see where your money goes and what to do next.
        </Animated.Text>
      </View>

      <Animated.View entering={FadeInDown.delay(700).duration(700)} style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/signup');
          }}
        >
          <Text style={styles.primaryText}>Get started</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/login')} style={{ marginTop: 16 }}>
          <Text style={styles.link}>I already have an account</Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 36 },
  subtitle: {
    fontSize: 16,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 23,
    paddingHorizontal: 12,
  },
  actions: { paddingBottom: 12 },
  primary: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 17,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  link: { color: colors.primaryDark, textAlign: 'center', fontSize: 15, fontWeight: '600' },
});
