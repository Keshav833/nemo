// PLACEHOLDER Nemo: a simple animated face built from Views.
// Once you have the real character art, replace the body with the images/Lottie
// but keep the same `mood` prop so every screen keeps working.
import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../lib/theme';

export type Mood = 'happy' | 'thinking' | 'worried' | 'celebrating';

export function Nemo({ size = 160, mood = 'happy' }: { size?: number; mood?: Mood }) {
  const float = useSharedValue(0);
  const blink = useSharedValue(1);

  // Floating speed depends on mood (celebrating bounces faster)
  useEffect(() => {
    float.value = 0;
    float.value = withRepeat(
      withTiming(1, {
        duration: mood === 'celebrating' ? 450 : 1800,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );
  }, [mood]);

  // Blink every few seconds
  useEffect(() => {
    blink.value = withRepeat(
      withSequence(withDelay(2600, withTiming(0.1, { duration: 90 })), withTiming(1, { duration: 120 })),
      -1
    );
  }, []);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -size * 0.07 * float.value }],
  }));
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));

  const eye = {
    width: size * 0.09,
    height: size * 0.14,
    borderRadius: size * 0.05,
    backgroundColor: colors.text,
  };

  const mouthW = size * 0.3;
  const mouth =
    mood === 'worried'
      ? { width: mouthW, height: size * 0.1, borderTopWidth: 4, borderTopLeftRadius: size, borderTopRightRadius: size }
      : mood === 'thinking'
      ? { width: size * 0.14, height: 4, borderRadius: 2, backgroundColor: colors.text }
      : mood === 'celebrating'
      ? {
          width: size * 0.26,
          height: size * 0.16,
          backgroundColor: colors.text,
          borderBottomLeftRadius: size,
          borderBottomRightRadius: size,
        }
      : { width: mouthW, height: size * 0.12, borderBottomWidth: 4, borderBottomLeftRadius: size, borderBottomRightRadius: size };

  return (
    <Animated.View style={[{ width: size, height: size }, floatStyle]}>
      <View style={[styles.body, { width: size, height: size, borderRadius: size / 2 }]}>
        <View style={[styles.eyes, { gap: size * 0.22, marginBottom: size * 0.1 }]}>
          <Animated.View style={[eye, eyeStyle]} />
          <Animated.View style={[eye, eyeStyle]} />
        </View>
        <View style={[{ borderColor: colors.text }, mouth]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  eyes: { flexDirection: 'row' },
});
