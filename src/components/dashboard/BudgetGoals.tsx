// Budget progress + savings goals cards. Both deep-link into the Money tab's
// Budgets / Goals segments via ?section= query params.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { SectionTitle } from './bits';
import { formatINR } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';
import type { DashboardData } from '../../lib/use-dashboard';

// Thin animated fill bar matching the Stitch h-2 pill track
function AnimatedBar({ ratio, color }: { ratio: number; color?: string }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withTiming(Math.min(ratio, 1), { duration: 600, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ratio]);
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View style={styles.barTrack}>
      <Animated.View style={[styles.barFill, { backgroundColor: color ?? barColor(ratio) }, style]} />
    </View>
  );
}

function barColor(ratio: number) {
  if (ratio >= 1) return colors.danger;
  if (ratio >= 0.8) return colors.warning;
  return colors.primary;
}

function statusColor(ratio: number, hasBudget: boolean) {
  if (!hasBudget) return colors.primaryText;
  if (ratio >= 1) return colors.dangerText;
  if (ratio >= 0.8) return colors.warningText;
  return colors.primaryText;
}

const CARD = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: colors.border,
  padding: space.lg,
} as const;

export function BudgetSection({ data }: { data: DashboardData }) {
  const router = useRouter();
  const goBudgets = () => {
    Haptics.selectionAsync();
    router.push('/money?section=budgets');
  };

  return (
    <View>
      <View style={styles.headerRow}>
        <SectionTitle>Budget</SectionTitle>
        <Pressable onPress={goBudgets} hitSlop={8}>
          <Text style={styles.seeAll}>Manage</Text>
        </Pressable>
      </View>

      {data.overallBudget ? (
        <Pressable style={[CARD, { marginBottom: space.sm }]} onPress={goBudgets}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitleLg}>Overall</Text>
            <Text style={[styles.status, { color: statusColor(data.overallBudget.ratio, true) }]}>
              {data.overallBudget.spent > data.overallBudget.amount
                ? `${formatINR(data.overallBudget.spent - data.overallBudget.amount)} over budget`
                : `${formatINR(data.overallBudget.amount - data.overallBudget.spent)} left`}
            </Text>
          </View>
          <Text style={styles.amounts}>
            {formatINR(data.overallBudget.spent)} / {formatINR(data.overallBudget.amount)}
          </Text>
          <AnimatedBar ratio={data.overallBudget.ratio} />
        </Pressable>
      ) : (
        <Pressable style={[CARD, { marginBottom: space.sm }]} onPress={goBudgets}>
          <Text style={styles.emptyText}>No overall budget yet — tap to set one.</Text>
        </Pressable>
      )}

      {data.topBudgets.map((b) => {
        const over = b.spent > b.budget;
        return (
          <Pressable key={b.category} style={[CARD, { marginBottom: space.sm, gap: space.xs }]} onPress={goBudgets}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>{b.label}</Text>
              <Text style={[styles.status, { color: statusColor(b.ratio, true) }]}>
                {over ? `${formatINR(b.spent - b.budget)} over budget` : `${formatINR(b.budget - b.spent)} left`}
              </Text>
            </View>
            <Text style={styles.amounts}>
              {formatINR(b.spent)} / {formatINR(b.budget)}
            </Text>
            <AnimatedBar ratio={b.ratio} />
          </Pressable>
        );
      })}
    </View>
  );
}

export function GoalsSection({ data }: { data: DashboardData }) {
  const router = useRouter();
  const goGoals = () => {
    Haptics.selectionAsync();
    router.push('/money?section=goals');
  };
  const goals = data.goals.slice(0, 3);

  return (
    <View>
      <View style={styles.headerRow}>
        <SectionTitle>Savings goals</SectionTitle>
        <Pressable onPress={goGoals} hitSlop={8}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      {goals.length === 0 ? (
        <Pressable style={CARD} onPress={goGoals}>
          <Text style={styles.emptyText}>No goals yet — tap to create one.</Text>
        </Pressable>
      ) : (
        goals.map((g, i) => {
          const target = Number(g.target_amount);
          const saved = Number(g.saved_amount);
          const pct = target > 0 ? Math.round((saved / target) * 100) : 0;
          const achieved = !!g.achieved_at || saved >= target;
          return (
            <Pressable key={g.id} style={[CARD, i > 0 && { marginTop: space.sm }]} onPress={goGoals}>
              <View style={styles.cardTop}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {g.title}
                  </Text>
                  {achieved ? <Ionicons name="trophy" size={16} color={colors.warningText} /> : null}
                </View>
                <Text style={[styles.status, { color: achieved ? colors.primaryText : colors.mutedText }]}>{pct}%</Text>
              </View>
              <Text style={styles.amounts}>
                {formatINR(saved)} / {formatINR(target)}
              </Text>
              <AnimatedBar ratio={target > 0 ? saved / target : 0} />
            </Pressable>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seeAll: { fontFamily: fonts.label, fontSize: 14, color: colors.primaryText, marginBottom: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  cardTitle: { fontFamily: fonts.label, fontSize: 15, color: colors.text, flexShrink: 1 },
  cardTitleLg: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  status: { fontFamily: fonts.label, fontSize: 11, flexShrink: 0 },
  amounts: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  emptyText: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  barTrack: { height: 8, backgroundColor: colors.subtle, borderRadius: radius.pill, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: radius.pill },
});
