// Recent transactions card (single bordered card, divided rows) +
// computed insight cards in the warning-container style.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SectionTitle } from './bits';
import { categoryLabel } from '../../lib/categories';
import { formatDate, formatINR } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';
import type { DashboardData } from '../../lib/use-dashboard';
import type { Transaction } from '../../lib/data/transactions';

// Category -> Ionicons glyph + tinted chip colors for the recent list
const CATEGORY_ICONS: Record<string, { icon: keyof typeof Ionicons.glyphMap; bg: string; fg: string }> = {
  housing: { icon: 'home', bg: colors.subtle, fg: colors.subtleText },
  groceries: { icon: 'cart', bg: colors.primaryTint, fg: colors.primaryText },
  transport: { icon: 'car-sport', bg: colors.subtle, fg: colors.subtleText },
  utilities: { icon: 'flash', bg: colors.subtle, fg: colors.subtleText },
  shopping: { icon: 'bag-handle', bg: colors.subtle, fg: colors.subtleText },
  entertainment: { icon: 'film', bg: colors.warningContainer, fg: colors.warningText },
  subscriptions: { icon: 'repeat', bg: colors.dangerContainer, fg: colors.dangerContainerText },
  healthcare: { icon: 'medkit', bg: colors.dangerContainer, fg: colors.dangerContainerText },
  debt: { icon: 'card', bg: colors.warningContainer, fg: colors.warningText },
  other: { icon: 'ellipse', bg: colors.subtle, fg: colors.subtleText },
};

function RecentRow({ tx, first }: { tx: Transaction; first: boolean }) {
  const isIncome = tx.type === 'income';
  const meta = isIncome
    ? { icon: 'arrow-down-circle' as const, bg: colors.primaryContainer, fg: colors.primaryText }
    : (CATEGORY_ICONS[tx.category ?? ''] ?? CATEGORY_ICONS.other);
  return (
    <View style={[styles.row, !first && styles.rowBorder]}>
      <View style={[styles.iconWrap, { backgroundColor: meta.bg }]}>
        <Ionicons name={meta.icon} size={19} color={meta.fg} />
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
      <Text style={[styles.rowAmount, isIncome && { color: colors.primaryText }]}>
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
        <View style={styles.card}>
          {data.recent.map((tx, i) => (
            <RecentRow key={tx.id} tx={tx} first={i === 0} />
          ))}
        </View>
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
          <Ionicons name="bulb" size={21} color={colors.warningText} style={{ marginTop: 1 }} />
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
  seeAll: { fontFamily: fonts.label, fontSize: 14, color: colors.primaryText, marginBottom: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, marginTop: 2 },
  rowAmount: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  empty: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    backgroundColor: colors.warningContainer,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    marginBottom: space.sm,
  },
  insightTitle: { fontFamily: fonts.label, fontSize: 15, color: colors.warningContainerText },
  insightBody: { fontFamily: fonts.body, fontSize: 13, color: colors.warningContainerText, marginTop: space.xs, lineHeight: 18 },
});
