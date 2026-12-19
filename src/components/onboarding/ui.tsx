// Shared building blocks for the onboarding flow, styled after the Stitch
// screens (stitch-screens/screens/onboarding-*): inline progress header,
// display-size titles, white Nemo-note card, and large tappable choice
// cards with coloured icon chips. Keyboard-safe: the bottom bar rides
// KeyboardStickyView (transform-only) per the rules in CHAT.md.
import { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { ProgressBar } from '../ProgressBar';
import { colors, fonts, radius, space } from '../../lib/theme';

// ---------- Nemo note: small white card with the mascot + one line ----------
export function NemoNote({ text }: { text: string }) {
  return (
    <View style={styles.note}>
      <Image
        source={require('../../assets/nemo.png')}
        style={styles.noteMascot}
        resizeMode="contain"
        accessibilityLabel="Nemo"
      />
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

export type IconTone = 'primary' | 'neutral' | 'warning' | 'danger';

const TONE_STYLES: Record<IconTone, { bg: string; fg: string }> = {
  primary: { bg: colors.primaryTint, fg: colors.primaryText },
  neutral: { bg: colors.neutral80, fg: colors.text },
  warning: { bg: colors.warningContainer, fg: colors.warningText },
  danger: { bg: colors.dangerContainer, fg: colors.dangerText },
};

// ---------- Choice card ----------
// variant 'row': icon-left card used for single-select lists (Work, About).
// variant 'tile': vertical icon-top card used for the 2-col Goals grid.
// variant 'pill': full-width rounded pill used for the Challenge list.
export function ChoiceCard({
  icon,
  title,
  subtitle,
  selected,
  onPress,
  variant = 'row',
  tone = 'primary',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  variant?: 'row' | 'tile' | 'pill';
  tone?: IconTone;
}) {
  const t = TONE_STYLES[tone];
  const chip = (
    <View style={[styles.iconChip, { backgroundColor: t.bg }, variant === 'tile' && styles.iconChipTile]}>
      <Ionicons name={icon} size={variant === 'tile' ? 22 : 24} color={t.fg} />
    </View>
  );

  if (variant === 'pill') {
    return (
      <Pressable
        style={({ pressed }) => [
          styles.pill,
          selected ? styles.pillSelected : styles.pillIdle,
          pressed && { opacity: 0.85 },
        ]}
        onPress={() => {
          Haptics.selectionAsync();
          onPress();
        }}
      >
        <Text style={[styles.pillText, selected && { color: colors.primaryTintText }]}>{title}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.choice,
        variant === 'tile' && styles.choiceTile,
        selected && styles.choiceSelected,
        pressed && { opacity: 0.85 },
      ]}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
    >
      {variant === 'tile' ? (
        <>
          {chip}
          <Text style={[styles.choiceTitle, selected && { color: colors.primaryTintText }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.choiceSub, selected && { color: colors.primaryTintText }]}>{subtitle}</Text>
          ) : null}
        </>
      ) : (
        <>
          {chip}
          <View style={{ flex: 1 }}>
            <Text style={styles.choiceTitle}>{title}</Text>
            {subtitle ? <Text style={styles.choiceSub}>{subtitle}</Text> : null}
          </View>
        </>
      )}
    </Pressable>
  );
}

// ---------- Step shell ----------
export function StepShell({
  stepKey,
  question,
  total,
  title,
  subtitle,
  note,
  onBack,
  children,
  footer,
}: {
  stepKey: string; // changing it re-triggers the enter animation
  question: number;
  total: number;
  title: string;
  subtitle?: string;
  note?: string;
  onBack?: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.bg }}>
        <View style={styles.header}>
          {onBack ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onBack();
              }}
              style={styles.backBtn}
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
          ) : (
            <View style={styles.backBtn} />
          )}
          <Text style={styles.progressText}>
            QUESTION {question} OF {total}
          </Text>
          <View style={styles.progressTrack}>
            <ProgressBar ratio={question / total} height={8} color={colors.primary} />
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: space.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View key={stepKey} entering={FadeInRight.duration(260)} style={{ gap: space.lg }}>
          <View style={{ gap: space.xs }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {note ? <NemoNote text={note} /> : null}
          {children}
        </Animated.View>
      </ScrollView>

      {/* Sticky bottom bar: KeyboardStickyView slides it above the keyboard
          with transforms only — never layout changes on keyboard events. */}
      <KeyboardStickyView offset={{ closed: 0, opened: 8 }} style={styles.footerWrap}>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>{footer}</View>
      </KeyboardStickyView>
    </View>
  );
}

// ---------- footer primitives ----------
export function ContinueButton({
  label = 'Continue',
  onPress,
  disabled,
  loading,
}: {
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.primary, (pressed || disabled || loading) && { opacity: 0.6 }]}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

export function SkipLink({ label = 'Skip this for now', onPress }: { label?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', paddingVertical: space.xs }}>
      <Text style={styles.skipText}>{label}</Text>
    </Pressable>
  );
}

export function FooterError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.footerError}>{message}</Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressText: {
    fontFamily: fonts.label,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: colors.primaryText,
  },
  progressTrack: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.lg },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.4, color: colors.text },
  subtitle: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.mutedText },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: space.md,
  },
  noteMascot: { width: 40, height: 40 },
  noteText: { flex: 1, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.text },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  choiceTile: { flexDirection: 'column', alignItems: 'flex-start', gap: space.sm },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  iconChip: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChipTile: { width: 44, height: 44 },
  choiceTitle: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  choiceSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.mutedText, marginTop: 2 },
  pill: {
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    alignItems: 'center',
  },
  pillIdle: { backgroundColor: colors.card, borderColor: colors.border },
  pillSelected: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  pillText: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  footerWrap: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footer: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.xs,
    backgroundColor: colors.bg,
  },
  primary: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: space.lg,
    alignItems: 'center',
  },
  primaryText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 15, letterSpacing: 0.1 },
  skipText: { fontFamily: fonts.label, fontSize: 15, color: colors.mutedText },
  footerError: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.dangerText,
    textAlign: 'center',
  },
});
