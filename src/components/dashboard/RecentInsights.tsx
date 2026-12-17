// Recent transactions list + computed insight cards.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SectionTitle } from './bits';
import { categoryLabel } from '../../lib/categories';
import { formatDate, formatINR } from '../../lib/money';
import { colors, radius } from '../../lib/theme';
import type { DashboardData } from '../../lib/use-dashboard';
import type { Transaction } from '../../lib/data/transactions';

// Category -> Ionicons glyph for the recent list
const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  housing: 'home',
  groceries: 'cart',
  transport: 'car-sport',
  utilities: 'flash',
  shopping: 'bag-handle',
  entertainment: 'film',
  subscriptions: 'repeat',
  healthcare: 'medkit',
  debt: 'card',
  other: 'ellipse',
};

function RecentRow({ tx }: { tx: Transaction }) {
  const isIncome = tx.type === 'income';
  const icon = isIncome ? 'arrow-down-circle' : (CATEGORY_ICONS[tx.category ?? ''] ?? 'ellipse');
  return (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: isIncome ? '#E7F6EF' : colors.bg }]}>
        <Ionicons name={icon} size={18} color={isIncome ? colors.primaryDark : colors.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {tx.description?.trim() || (tx.category ? categoryLabel(tx.category) : isIncome ? 'Income' : 'Expense')}
        </Text>
        <Text style={styles.rowSub}>
          {formatDate(tx.occurred_on)}
          {tx.category && tx.type === 'expense' ? ` · ${categoryLabel(tx.category)}` : ''}
        </Text>
      </View>
      <Text style={[styles.rowAmount, isIncome && { color: colors.primaryDark }]}>
        {isIncome ? '+' : '-'}
        {formatINR(Number(tx.amount))}
      </Text>
    </View>
  );
}

export function RecentSection({ data }: { data: DashboardData }) {
  const router = useRouter();
  return (
    <View>
      <View style={styles.headerRow}>
        <SectionTitle>Recent</SectionTitle>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            router.push('/money?section=expenses');
          }}
          hitSlop={8}
        >
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>
      {data.recent.length === 0 ? (
        <Text style={styles.empty}>No transactions yet — they will show up here.</Text>
      ) : (
        data.recent.map((tx) => <RecentRow key={tx.id} tx={tx} />)
      )}
    </View>
  );
}

export function InsightsSection({ data }: { data: DashboardData }) {
  if (data.insights.length === 0) return null;
  return (
    <View>
      <SectionTitle>Insights</SectionTitle>
      {data.insights.map((insight) => (
        <View key={insight.id} style={styles.insightCard}>
          <View style={styles.insightIcon}>
            <Ionicons name="bulb" size={16} color="#B45309" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.insightTitle}>{insight.title}</Text>
            <Text style={styles.insightBody}>{insight.body}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seeAll: { fontSize: 13, fontWeight: '700', color: colors.primaryDark, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 8,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  rowSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  rowAmount: { fontSize: 14, fontWeight: '700', color: colors.text },
  empty: { fontSize: 13, color: colors.muted },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFDF5',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#F3E3B8',
    padding: 12,
    marginBottom: 8,
  },
  insightIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFF4E0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  insightTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  insightBody: { fontSize: 12, color: colors.muted, marginTop: 2, lineHeight: 17 },
});
