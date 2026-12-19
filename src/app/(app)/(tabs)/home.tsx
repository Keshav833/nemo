// Home dashboard: gradient hero (greeting + available + stats), spending
// donut, budget/goals progress, recent transactions, insights.
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { EmptyState, ErrorState } from '../../../components/feedback';
import { FirstRun } from '../../../components/FirstRun';
import { Skeleton } from '../../../components/dashboard/bits';
import { SummaryCard } from '../../../components/dashboard/SummaryCard';
import { DonutChart } from '../../../components/dashboard/DonutChart';
import { BudgetSection, GoalsSection } from '../../../components/dashboard/BudgetGoals';
import { RecentSection, InsightsSection } from '../../../components/dashboard/RecentInsights';
import { useDashboard, type DashboardData } from '../../../lib/use-dashboard';
import { colors, fonts, radius, space } from '../../../lib/theme';

// True when the account has literally no financial data yet
function isBrandNew(data: DashboardData): boolean {
  return (
    data.transactionCount === 0 &&
    data.incomeMonthly === 0 &&
    data.goals.length === 0 &&
    data.breakdown.length === 0 &&
    data.overallBudget == null
  );
}

function DashboardSkeleton() {
  return (
    <View>
      <Skeleton height={260} style={{ borderRadius: radius.lg }} />
      <Skeleton height={200} style={{ marginTop: space.section, borderRadius: radius.lg }} />
      <Skeleton height={90} style={{ marginTop: space.section, borderRadius: radius.lg }} />
      <Skeleton height={90} style={{ marginTop: space.sm, borderRadius: radius.lg }} />
      <Skeleton height={140} style={{ marginTop: space.section, borderRadius: radius.lg }} />
    </View>
  );
}

export default function Home() {
  const { loading, error, data, reload } = useDashboard();

  // First run (or a returning user who hasn't finished setup) goes through
  // the conversational onboarding before seeing the dashboard.
  if (data && !data.onboardingCompleted) {
    return <Redirect href="/(app)/onboarding" />;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} tintColor={colors.primary} />}
      >
        {loading && !data ? (
          <DashboardSkeleton />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data ? (
          <>
            {/* Gradient hero: greeting + available + 2x2 stats */}
            <SummaryCard data={data} />

            {data.userId ? <FirstRun userId={data.userId} /> : null}

            {isBrandNew(data) ? (
              <View style={{ marginTop: space.section }}>
                <EmptyState
                  title="Welcome to Nemo!"
                  subtitle="Add your income and first expense in the Money tab — I'll start spotting patterns right away."
                />
              </View>
            ) : (
              <>
                {/* Spending breakdown card */}
                <View style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>Spending breakdown</Text>
                    <Text style={styles.cardHint}>This month</Text>
                  </View>
                  {data.breakdown.length === 0 ? (
                    <Text style={styles.emptyText}>No spending recorded this month yet.</Text>
                  ) : (
                    <DonutChart slices={data.breakdown} total={data.breakdownTotal} estimated={data.breakdownEstimated} />
                  )}
                </View>

                <BudgetSection data={data} />
                <GoalsSection data={data} />
                <RecentSection data={data} />
                <InsightsSection data={data} />
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 8, paddingTop: space.md, paddingBottom: 110, gap: space.section },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.lg,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  cardHint: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  emptyText: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, textAlign: 'center', paddingVertical: space.lg },
});
