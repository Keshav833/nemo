// Hero card: gradient background, Nemo greeting, big "Available" focal number,
// budget-used pill, and a 2x2 grid of frosted-glass month stats.
// Every stat carries a SourceTag (Actual / Estimated / Calculated); tapping a
// tag explains where the number came from.
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GradientBg } from '../Gradient';
import { CountUp, SourceTag } from './bits';
import { colors, fonts, radius, space } from '../../lib/theme';
import { currentMonth, monthLabel } from '../../lib/money';
import type { DashboardData } from '../../lib/use-dashboard';

const EXPLANATIONS = {
  income: 'Estimated: your income sources normalised to a monthly figure (e.g. weekly × 52 ÷ 12).',
  spent: 'Actual: sum of confirmed expense transactions recorded this month.',
  available: 'Calculated: estimated monthly income minus actual spending.',
  savings: 'Actual: your current savings balance from your profile.',
} as const;

const FROSTED = {
  backgroundColor: 'rgba(255,255,255,0.10)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.15)',
  borderRadius: radius.md,
  padding: space.md,
} as const;

function Stat({
  label,
  value,
  kind,
  infoKey,
  dash,
  accent,
}: {
  label: string;
  value: number | null; // null -> show "—"
  kind: 'actual' | 'estimated' | 'calculated';
  infoKey: keyof typeof EXPLANATIONS;
  dash?: boolean;
  accent?: boolean;
}) {
  return (
    <View style={[FROSTED, styles.statFlex]}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <Pressable onPress={() => Alert.alert(label, EXPLANATIONS[infoKey])} hitSlop={8}>
          <SourceTag kind={kind} />
        </Pressable>
      </View>
      {dash || value == null ? (
        <Text style={styles.statValue}>—</Text>
      ) : (
        <CountUp value={value} style={[styles.statValue, accent && { color: colors.primaryContainer }]} />
      )}
    </View>
  );
}

export function SummaryCard({ data }: { data: DashboardData }) {
  const budgetPct =
    data.overallBudget && data.overallBudget.amount > 0
      ? Math.round((data.overallBudget.spent / data.overallBudget.amount) * 100)
      : null;
  const overBudget = budgetPct != null && budgetPct > 100;
  const firstName = data.name?.split(' ')[0];

  return (
    <View style={styles.card}>
      <GradientBg glowPosition="bottom-right" />

      {/* Greeting: circular avatar + name */}
      <View style={styles.greeting}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(data.name ?? 'N').charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.hello}>Hi{firstName ? `, ${firstName}` : ''}!</Text>
      </View>

      {/* Focal: available balance */}
      <View style={styles.focal}>
        <Text style={styles.focalLabel}>Available · {monthLabel(currentMonth())}</Text>
        <CountUp
          value={Math.max(data.available, 0)}
          style={styles.focalValue}
        />
        {budgetPct != null ? (
          <View style={styles.pill}>
            <Ionicons
              name={overBudget ? 'alert-circle' : 'trending-up'}
              size={13}
              color={colors.card}
            />
            <Text style={styles.pillText}>
              {overBudget ? `${budgetPct}% budget used · Over budget` : `${budgetPct}% budget used · On track`}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 2x2 frosted stats — equal quarters */}
      <View style={styles.statsGrid}>
        <View style={styles.statRow}>
          <Stat label="Income" value={data.incomeMonthly} kind="estimated" infoKey="income" dash={data.incomeMonthly === 0} />
          <Stat label="Spent" value={data.spent} kind="actual" infoKey="spent" dash={data.spent === 0 && data.transactionCount === 0} />
        </View>
        <View style={styles.statRow}>
          <Stat label="Available" value={data.available} kind="calculated" infoKey="available" dash={data.incomeMonthly === 0} accent />
          <Stat label="Savings" value={data.savings} kind="actual" infoKey="savings" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    padding: space.lg,
    gap: space.lg,
    elevation: 4,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.display, fontSize: 22, color: colors.card },
  hello: { fontFamily: fonts.headline, fontSize: 22, lineHeight: 28, color: colors.card },
  focal: { alignItems: 'center', gap: space.xs, paddingVertical: space.xs },
  focalLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.primaryContainer },
  focalValue: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    color: colors.card,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    marginTop: space.xs,
  },
  pillText: { fontFamily: fonts.label, fontSize: 11, color: colors.card },
  statsGrid: { gap: space.sm },
  statRow: { flexDirection: 'row', gap: space.sm },
  statFlex: { flex: 1 },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  statLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.primaryContainer },
  statValue: {
    fontFamily: fonts.headline,
    fontSize: 20,
    lineHeight: 26,
    color: colors.card,
    marginTop: space.xs,
  },
});
