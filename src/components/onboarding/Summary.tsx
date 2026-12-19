// Summary screen styled after the Stitch OnboardingSummary screen:
// "<name>, here's the picture so far" — 2-col stat cards, a tinted
// "Left after those expenses" card, and a focus line. Every card jumps
// back to its question; the parent returns here after that step is saved.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Nemo, type Mood } from '../Nemo';
import { CHALLENGE_OPTIONS, GOAL_OPTIONS, amountOrNull, type OnboardingForm, type OnboardingStepId } from '../../lib/data/onboarding';
import { formatINR, monthlyFromFrequency } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';

function Pill({ label, tone = 'subtle' }: { label: string; tone?: 'subtle' | 'card' | 'amber' }) {
  const bg = tone === 'card' ? colors.card : tone === 'amber' ? colors.warningContainer : colors.subtle;
  const fg = tone === 'card' ? colors.primaryTintText : tone === 'amber' ? colors.warningText : colors.subtleText;
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function StatCard({
  label,
  value,
  pill = 'Estimated',
  sub,
  negative,
  onPress,
}: {
  label: string;
  value: string;
  pill?: string;
  sub?: string;
  negative?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.stat, pressed && { opacity: 0.85 }]}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
    >
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <Pill label={pill} tone={negative ? 'amber' : 'subtle'} />
      </View>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
      <Ionicons name="pencil-outline" size={13} color={colors.muted} style={{ alignSelf: 'flex-end' }} />
    </Pressable>
  );
}

export function SummaryStep({
  form,
  name,
  mood,
  message,
  onEdit,
}: {
  form: OnboardingForm;
  name: string;
  mood: Mood;
  message: string;
  onEdit: (step: OnboardingStepId) => void;
}) {
  const incomeMonthly = form.incomes.reduce((s, i) => {
    const amt = amountOrNull(i.amount);
    return s + (amt != null ? monthlyFromFrequency(amt, i.frequency) : 0);
  }, 0);
  const expensesTotal = Object.values(form.expenses).reduce((s, t) => s + (amountOrNull(t ?? '') ?? 0), 0);
  const left = incomeMonthly - expensesTotal;
  const hasNumbers = incomeMonthly > 0 || expensesTotal > 0;
  const negative = hasNumbers && left < 0;

  const savingsAmt = amountOrNull(form.savings);

  const goalLabels = form.goals
    .map((g) => GOAL_OPTIONS.find((o) => o.key === g)?.label as string | undefined)
    .filter((x): x is string => typeof x === 'string');
  const challengeLabels = form.challenges
    .map((c) => CHALLENGE_OPTIONS.find((o) => o.key === c)?.label as string | undefined)
    .filter((x): x is string => typeof x === 'string');
  const focusText = [
    goalLabels.length ? `Focus: ${goalLabels.slice(0, 2).join(', ')}${goalLabels.length > 2 ? '…' : ''}` : null,
    challengeLabels.length ? `Hard part: ${challengeLabels[0]}` : null,
  ]
    .filter(Boolean)
    .join('  ');

  const employmentLabel =
    form.employment === 'employed'
      ? 'Employed'
      : form.employment === 'self_employed'
        ? 'Self-employed'
        : form.employment === 'student'
          ? 'Student'
          : form.employment === 'between_roles'
            ? 'Between roles'
            : null;

  return (
    <View style={{ gap: space.lg }}>
      <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center', gap: space.sm }}>
        <Nemo size={96} mood={mood} />
      </Animated.View>

      <View style={{ gap: space.xs }}>
        <Text style={styles.title}>
          {name ? `${name}, here’s the picture so far.` : 'Here’s the picture so far.'}
        </Text>
        <Text style={styles.subtitle}>
          Built only from what you entered. You can change any of it later.
        </Text>
        {message ? <Text style={styles.nemoLine}>{message}</Text> : null}
      </View>

      {/* 2-col stat grid: income + expenses (savings wraps to a third cell). */}
      <View style={styles.grid}>
        <View style={styles.gridCell}>
          <StatCard
            label="Monthly income"
            value={incomeMonthly > 0 ? formatINR(incomeMonthly) : '—'}
            sub="From the income you told me"
            onPress={() => onEdit('income')}
          />
        </View>
        <View style={styles.gridCell}>
          <StatCard
            label="Listed expenses"
            value={expensesTotal > 0 ? formatINR(expensesTotal) : '—'}
            sub="Monthly estimates you gave me"
            onPress={() => onEdit('spending')}
          />
        </View>
        <View style={styles.gridCell}>
          <StatCard
            label="Savings so far"
            value={savingsAmt != null ? formatINR(savingsAmt) : '—'}
            sub="What you’ve set aside"
            onPress={() => onEdit('savings')}
          />
        </View>
      </View>

      {/* Left after expenses — tinted card like the Stitch summary. */}
      <Pressable
        style={({ pressed }) => [styles.leftCard, pressed && { opacity: 0.9 }]}
        onPress={() => {
          Haptics.selectionAsync();
          onEdit('income');
        }}
      >
        <View style={styles.statTop}>
          <Text style={[styles.statLabel, { color: colors.primaryTintText }]}>Left after those expenses</Text>
          <Pill label={negative ? 'Over' : 'Calculated'} tone="card" />
        </View>
        <Text style={[styles.statValue, { color: colors.primaryTintText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {hasNumbers ? formatINR(left) : '—'}
        </Text>
        <Text style={[styles.statSub, { color: colors.primaryTintText }]}>
          {hasNumbers
            ? `Estimate${employmentLabel ? ` · ${employmentLabel}` : ''}`
            : 'Add income or expenses to see this'}
        </Text>
      </Pressable>

      {focusText ? (
        <View style={styles.focusCard}>
          <Ionicons name="flag-outline" size={18} color={colors.primaryText} />
          <Text style={styles.focusText}>{focusText}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: colors.text,
  },
  subtitle: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.mutedText },
  nemoLine: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: colors.primaryText },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  gridCell: { width: '48%' },
  stat: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.xs,
    height: '100%',
  },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  statLabel: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.mutedText, flexShrink: 1 },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.xs + 2, paddingVertical: 2 },
  pillText: { fontFamily: fonts.label, fontSize: 11, lineHeight: 14 },
  statValue: { fontFamily: fonts.headline, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: ['tabular-nums'] },
  statSub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.mutedText },
  leftCard: {
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.xs,
  },
  focusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  focusText: { flex: 1, fontFamily: fonts.label, fontSize: 15, lineHeight: 22, color: colors.primaryTintText },
});
