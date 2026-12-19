import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Nemo } from '../components/Nemo';
import { GradientBg } from '../components/Gradient';
import { GRADIENT, colors, fonts, radius, space } from '../lib/theme';

export default function Splash() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // White sheet starts fully below the screen and slides up to its resting
  // place — an explicit translateY so the bottom-to-top motion is guaranteed
  // regardless of entering-animation quirks.
  const sheetY = useSharedValue(700);
  useEffect(() => {
    sheetY.value = withDelay(
      500,
      withTiming(0, { duration: 750, easing: Easing.out(Easing.cubic) })
    );
  }, [sheetY]);
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sheetY.value }] }));

  return (
    <View style={styles.screen}>
      {/* Full-screen gradient hero — same GradientBg as the native splash,
          so the handoff from the splash image is seamless */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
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

      {/* White sheet lifts up from the bottom, revealing the Get Started actions */}
      <Animated.View style={[styles.sheet, sheetStyle]}>
        <SafeAreaView edges={['bottom']} style={styles.actionsWrap}>
          <View style={styles.actions}>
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
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: GRADIENT.to },
  heroContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    paddingBottom: 190, // keep content clear of the rising sheet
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
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
  },
  actionsWrap: { backgroundColor: colors.card },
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
