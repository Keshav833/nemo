// Expenses segment: month navigator, category filter chips, date-grouped list,
// add/edit sheet, long-press delete with confirmation.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { EmptyState, ErrorState, Loading } from '../feedback';
import { Chip, ChipRow } from '../form';
import { MonthNav } from './MonthNav';
import { ConfirmDelete } from './ConfirmDelete';
import { ExpenseForm } from './ExpenseForm';
import { EXPENSE_CATEGORIES, CATEGORY_LABELS } from '../../lib/categories';
import { formatDate, formatINR } from '../../lib/money';
import { colors, radius } from '../../lib/theme';
import {
  deleteExpense,
  listExpenses,
  type Transaction,
} from '../../lib/data/transactions';

type SheetState = { mode: 'create' } | { mode: 'edit'; tx: Transaction } | null;

export function ExpensesView({ month, onMonthChange }: { month: string; onMonthChange: (m: string) => void }) {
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
      <MonthNav month={month} onChange={onMonthChange} />

      {/* Category filter chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 10 }}>
        <ChipRow>
          <Chip label="All" selected={categoryFilter === null} onPress={() => setCategoryFilter(null)} />
          {EXPENSE_CATEGORIES.map((c) => (
            <Chip key={c} label={CATEGORY_LABELS[c]} selected={categoryFilter === c} onPress={() => setCategoryFilter(c)} />
          ))}
        </ChipRow>
      </ScrollView>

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
        <ScrollView contentContainerStyle={{ paddingBottom: 90 }}>
          <Text style={styles.total}>
            {formatINR(total)} <Text style={styles.totalLabel}>this month</Text>
          </Text>
          {groups.map((group) => (
            <View key={group.date} style={{ marginBottom: 8 }}>
              <Text style={styles.dateHeader}>{formatDate(group.date)}</Text>
              {group.data.map((tx) => (
                <Pressable
                  key={tx.id}
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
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
              ))}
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
        <Ionicons name="add" size={28} color="#fff" />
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
      />
    </View>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 12 },
  totalLabel: { fontSize: 13, fontWeight: '600', color: colors.muted },
  dateHeader: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', marginBottom: 6, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  rowAmount: { fontSize: 15, fontWeight: '700', color: colors.text },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
});
