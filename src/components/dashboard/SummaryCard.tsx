// Month summary card: Income / Spent / Available / Savings.
// Every stat carries a SourceTag (Actual / Estimated / Calculated); tapping a
// tag explains where the number came from.
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { CountUp, SourceTag } from './bits';
import { colors, radius } from '../../lib/theme';
import { formatINR } from '../../lib/money';
import type { DashboardData } from '../../lib/use-dashboard';

const EXPLANATIONS = {
  income: 'Estimated: your income sources normalised to a monthly figure (e.g. weekly × 52 ÷ 12).',
  spent: 'Actual: sum of confirmed expense transactions recorded this month.',
  available: 'Calculated: estimated monthly income minus actual spending.',
  savings: 'Actual: your current savings balance from your profile.',
} as const;

function Stat({
  label,
  value,
  kind,
  infoKey,
  dash,
}: {
  label: string;
  value: number | null; // null -> show "—"
  kind: 'actual' | 'estimated' | 'calculated';
  infoKey: keyof typeof EXPLANATIONS;
  dash?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <Pressable onPress={() => Alert.alert(label, EXPLANATIONS[infoKey])} hitSlop={8}>
          <SourceTag kind={kind} />
        </Pressable>
      </View>
      {dash || value == null ? (
        <Text style={styles.statValue}>—</Text>
      ) : (
        <CountUp value={value} />
      )}
    </View>
  );
}

export function SummaryCard({ data }: { data: DashboardData }) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Stat label="Income" value={data.incomeMonthly} kind="estimated" infoKey="income" dash={data.incomeMonthly === 0} />
        <Stat label="Spent" value={data.spent} kind="actual" infoKey="spent" dash={data.spent === 0 && data.transactionCount === 0} />
      </View>
      <View style={styles.row}>
        <Stat label="Available" value={data.available} kind="calculated" infoKey="available" dash={data.incomeMonthly === 0} />
        <Stat label="Savings" value={data.savings} kind="actual" infoKey="savings" />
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
    padding: 16,
  },
  row: { flexDirection: 'row' },
  stat: { flex: 1, paddingVertical: 6 },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  statLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 4 },
});
