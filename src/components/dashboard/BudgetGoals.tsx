// Budget progress + savings goals strips. Both deep-link into the Money tab's
// Budgets / Goals segments via ?section= query params.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { SectionTitle } from './bits';
import { formatINR } from '../../lib/money';
import { colors, radius } from '../../lib/theme';
import type { DashboardData } from '../../lib/use-dashboard';

// Small animated fill used for goal/budget bars (reanimated width %)
function AnimatedBar({ ratio }: { ratio: number }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withTiming(Math.min(ratio, 1), { duration: 800, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ratio]);
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View style={styles.barTrack}>
      <Animated.View style={[styles.barFill, style, ratio >= 1 ? { backgroundColor: colors.danger } : ratio >= 0.8 ? { backgroundColor: '#F59E0B' } : null]} />
    </View>
  );
}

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
        <Pressable style={styles.card} onPress={goBudgets}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>Overall</Text>
            <Text style={styles.cardAmounts}>
              {formatINR(data.overallBudget.spent)} / {formatINR(data.overallBudget.amount)}
            </Text>
          </View>
          <AnimatedBar ratio={data.overallBudget.ratio} />
          <Text style={[styles.remaining, data.overallBudget.spent > data.overallBudget.amount && { color: colors.danger }]}>
            {data.overallBudget.spent > data.overallBudget.amount
              ? `${formatINR(data.overallBudget.spent - data.overallBudget.amount)} over budget`
              : `${formatINR(data.overallBudget.amount - data.overallBudget.spent)} left`}
          </Text>
        </Pressable>
      ) : (
        <Pressable style={styles.card} onPress={goBudgets}>
          <Text style={styles.emptyText}>No overall budget yet — tap to set one.</Text>
        </Pressable>
      )}

      {data.topBudgets.map((b) => (
        <Pressable key={b.category} style={[styles.card, { marginTop: 8 }]} onPress={goBudgets}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>{b.label}</Text>
            <Text style={styles.cardAmounts}>
              {formatINR(b.spent)} / {formatINR(b.budget)}
            </Text>
          </View>
          <AnimatedBar ratio={b.ratio} />
        </Pressable>
      ))}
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
        <Pressable style={styles.card} onPress={goGoals}>
          <Text style={styles.emptyText}>No goals yet — tap to create one.</Text>
        </Pressable>
      ) : (
        goals.map((g) => {
          const target = Number(g.target_amount);
          const saved = Number(g.saved_amount);
          const achieved = !!g.achieved_at || saved >= target;
          return (
            <Pressable key={g.id} style={styles.card} onPress={goGoals}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {g.title}
                </Text>
                {achieved ? <Ionicons name="trophy" size={14} color={colors.primary} /> : null}
              </View>
              <Text style={styles.goalAmounts}>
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
  seeAll: { fontSize: 13, fontWeight: '700', color: colors.primaryDark, marginBottom: 10 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text, flexShrink: 1 },
  cardAmounts: { fontSize: 12, fontWeight: '600', color: colors.muted },
  remaining: { fontSize: 12, color: colors.muted, marginTop: 6 },
  emptyText: { fontSize: 13, color: colors.muted },
  goalAmounts: { fontSize: 12, color: colors.muted, marginBottom: 6 },
  barTrack: { height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: colors.primary, borderRadius: 4 },
});
