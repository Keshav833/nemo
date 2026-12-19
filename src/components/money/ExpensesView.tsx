// Expenses segment: category filter chips, date-grouped card list with
// per-row delete, add/edit sheet, long-press delete with confirmation.
// The month navigator lives in the screen's gradient header.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { EmptyState, ErrorState, Loading } from '../feedback';
import { ConfirmDelete } from './ConfirmDelete';
import { ExpenseForm } from './ExpenseForm';
import { EXPENSE_CATEGORIES, CATEGORY_LABELS } from '../../lib/categories';
import { formatDate, formatINR } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';
import {
  deleteExpense,
  listExpenses,
  type Transaction,
} from '../../lib/data/transactions';
import { useDataVersionReload } from '../../lib/data-version';
import { useRouter } from 'expo-router';

type SheetState = { mode: 'create' } | { mode: 'edit'; tx: Transaction } | null;

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.chip, selected && styles.chipActive]}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function ExpensesView({ month }: { month: string }) {
  const [expenses, setExpenses] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setExpenses(await listExpenses(month, categoryFilter ?? undefined));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  }, [month, categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);
  useDataVersionReload(load);

  const router = useRouter();

  // Group the flat list by date for section headers ("Today", "15 Dec", ...)
  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of expenses) {
      const list = map.get(tx.occurred_on) ?? [];
      list.push(tx);
      map.set(tx.occurred_on, list);
    }
    return [...map.entries()].map(([date, data]) => ({ date, data }));
  }, [expenses]);

  const total = expenses.reduce((sum, tx) => sum + Number(tx.amount), 0);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExpense(deleteTarget.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDeleteTarget(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Category filter chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: space.md }}>
        <View style={styles.chipRow}>
          <FilterChip label="All" selected={categoryFilter === null} onPress={() => setCategoryFilter(null)} />
          {EXPENSE_CATEGORIES.map((c) => (
            <FilterChip key={c} label={CATEGORY_LABELS[c]} selected={categoryFilter === c} onPress={() => setCategoryFilter(c)} />
          ))}
        </View>
      </ScrollView>

      {/* Bank-statement import entry point */}
      <Pressable
        style={({ pressed }) => [styles.importCard, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push('/statement');
        }}
      >
        <View style={styles.importIcon}>
          <Ionicons name="document-text" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.importTitle}>Upload bank statement</Text>
          <Text style={styles.importSub}>Nemo reads the PDF and sorts your transactions</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>

      {loading ? (
        <Loading label="Loading expenses…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : expenses.length === 0 ? (
        <EmptyState
          title="No expenses yet"
          subtitle={categoryFilter ? 'Try a different category or month.' : 'Tap + to add your first expense.'}
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 96, gap: space.md }}>
          <View style={styles.totalRow}>
            <Text style={styles.total}>{formatINR(total)}</Text>
            <Text style={styles.totalHint}>this month</Text>
          </View>
          {groups.map((group) => (
            <View key={group.date} style={{ gap: space.xs }}>
              <Text style={styles.dateHeader}>{formatDate(group.date)}</Text>
              <View style={styles.card}>
                {group.data.map((tx, i) => (
                  <View key={tx.id} style={[styles.rowWrap, i > 0 && styles.rowBorder]}>
                    <Pressable
                      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
                      onPress={() => setSheet({ mode: 'edit', tx })}
                      onLongPress={() => setDeleteTarget(tx)}
                      delayLongPress={350}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {tx.description?.trim() || CATEGORY_LABELS[tx.category ?? ''] || 'Expense'}
                        </Text>
                        <Text style={styles.rowSub}>{CATEGORY_LABELS[tx.category ?? ''] ?? tx.category}</Text>
                      </View>
                      <Text style={styles.rowAmount}>-{formatINR(Number(tx.amount))}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.deleteBtn}
                      onPress={() => setDeleteTarget(tx)}
                      hitSlop={6}
                      accessibilityLabel="Delete expense"
                    >
                      <Ionicons name="trash-outline" size={17} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Floating add button */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setSheet({ mode: 'create' });
        }}
      >
        <Ionicons name="add" size={26} color={colors.onPrimary} />
      </Pressable>

      <ExpenseForm
        visible={sheet !== null}
        initial={sheet?.mode === 'edit' ? sheet.tx : null}
        onClose={() => setSheet(null)}
        onSaved={load}
      />

      <ConfirmDelete
        visible={deleteTarget !== null}
        title="Delete expense?"
        message={deleteTarget ? `${formatINR(Number(deleteTarget.amount))} — ${deleteTarget.description || 'no description'}` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', gap: space.sm },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
  },
  chipActive: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { fontFamily: fonts.label, fontSize: 12, color: colors.text },
  chipTextActive: { color: colors.card },
  importCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.md,
    marginBottom: space.md,
  },
  importIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importTitle: { fontFamily: fonts.label, fontSize: 14, color: colors.text },
  importSub: { fontFamily: fonts.body, fontSize: 12, color: colors.mutedText, marginTop: 2 },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  total: { fontFamily: fonts.headline, fontSize: 20, lineHeight: 26, color: colors.text },
  totalHint: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  dateHeader: { fontFamily: fonts.label, fontSize: 12, color: colors.mutedText, paddingHorizontal: space.xs },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  rowWrap: { flexDirection: 'row', alignItems: 'center' },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
  },
  rowTitle: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, marginTop: 2 },
  rowAmount: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  deleteBtn: { paddingHorizontal: space.md, paddingVertical: space.lg },
  fab: {
    position: 'absolute',
    right: space.margin,
    bottom: 84,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
});
