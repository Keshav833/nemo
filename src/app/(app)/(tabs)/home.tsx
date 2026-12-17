// Home dashboard: greeting + Nemo status, month summary, spending donut,
// budget/goals progress, recent transactions, insights, Ask Nemo FAB.
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Nemo } from '../../../components/Nemo';
import { EmptyState, ErrorState } from '../../../components/feedback';
import { Skeleton, SectionTitle } from '../../../components/dashboard/bits';
import { SummaryCard } from '../../../components/dashboard/SummaryCard';
import { DonutChart } from '../../../components/dashboard/DonutChart';
import { BudgetSection, GoalsSection } from '../../../components/dashboard/BudgetGoals';
import { RecentSection, InsightsSection } from '../../../components/dashboard/RecentInsights';
import { useDashboard, type DashboardData } from '../../../lib/use-dashboard';
import { colors, radius } from '../../../lib/theme';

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
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
        <Skeleton width={72} height={72} style={{ borderRadius: 36 }} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Skeleton width="60%" height={20} />
          <Skeleton width="90%" height={14} style={{ marginTop: 8 }} />
        </View>
      </View>
      <Skeleton height={120} />
      <Skeleton height={200} style={{ marginTop: 24 }} />
      <Skeleton height={90} style={{ marginTop: 24 }} />
      <Skeleton height={90} style={{ marginTop: 12 }} />
      <Skeleton height={140} style={{ marginTop: 24 }} />
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const { loading, error, data, mood, message, reload } = useDashboard();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} tintColor={colors.primary} />}
      >
        {/* Greeting + Nemo (mood reflects overall financial status) */}
        <View style={styles.greeting}>
          <Nemo size={76} mood={mood} />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.hello}>Hi{data?.name ? `, ${data.name.split(' ')[0]}` : ''}!</Text>
            <Text style={styles.message}>{message}</Text>
          </View>
        </View>

        {loading && !data ? (
          <DashboardSkeleton />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data ? (
          <>
            <SectionTitle>This month</SectionTitle>
            <SummaryCard data={data} />

            {isBrandNew(data) ? (
              <View style={{ marginTop: 24 }}>
                <EmptyState
                  title="Welcome to Nemo!"
                  subtitle="Add your income and first expense in the Money tab — I'll start spotting patterns right away."
                />
              </View>
            ) : (
              <>
                {/* Spending breakdown donut (real data, or onboarding estimates) */}
                <SectionTitle>Spending breakdown</SectionTitle>
                <View style={styles.card}>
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

      {/* Floating "Ask Nemo" button -> Nemo chat tab */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push('/nemo');
        }}
      >
        <Ionicons name="chatbubble-ellipses" size={20} color="#fff" />
        <Text style={styles.fabText}>Ask Nemo</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 110 },
  greeting: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  hello: { fontSize: 24, fontWeight: '800', color: colors.text },
  message: { fontSize: 13, color: colors.muted, marginTop: 4, lineHeight: 18 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  emptyText: { fontSize: 13, color: colors.muted, textAlign: 'center', paddingVertical: 16 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 13,
    elevation: 5,
  },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
