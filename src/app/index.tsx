import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Nemo } from '../components/Nemo';
import { GradientBg } from '../components/Gradient';
import { colors, fonts, radius, space } from '../lib/theme';

export default function Splash() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      {/* Gradient hero occupying the top ~62% of the screen */}
      <View style={styles.hero}>
        <GradientBg glowPosition="bottom-right" />
        <View style={[styles.heroContent, { paddingTop: insets.top + space.xl }]}>
          <Animated.View entering={FadeInDown.duration(700)}>
            <Nemo size={170} mood="happy" />
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(250).duration(700)} style={styles.title}>
            Hi, I'm Nemo
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(450).duration(700)} style={styles.subtitle}>
            Your personal finance companion. I help you see where your money goes and what to do next.
          </Animated.Text>
        </View>
      </View>

      <SafeAreaView edges={['bottom']} style={styles.actionsWrap}>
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
          <Pressable onPress={() => router.push('/login')} style={{ marginTop: 8 }}>
            <Text style={styles.link}>I already have an account</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: {
    flex: 1.15,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    overflow: 'hidden',
  },
  heroContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    color: colors.card,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.primaryContainer,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  actionsWrap: { backgroundColor: colors.bg },
  actions: { paddingHorizontal: space.xl, paddingVertical: space.xl, alignItems: 'center' },
  primary: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 16,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    width: '100%',
    elevation: 2,
  },
  primaryText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 16, letterSpacing: 0.1 },
  link: { color: colors.primaryText, fontFamily: fonts.label, fontSize: 15, paddingVertical: space.sm, paddingHorizontal: space.md },
});
