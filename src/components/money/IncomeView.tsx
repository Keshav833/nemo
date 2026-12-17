// Income segment: recurring income sources with "≈ ₹X / month" normalisation.
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { EmptyState, ErrorState, Loading } from '../feedback';
import { ConfirmDelete } from './ConfirmDelete';
import { IncomeForm } from './IncomeForm';
import { FREQUENCY_LABELS } from '../../lib/categories';
import { formatINR, monthlyFromFrequency } from '../../lib/money';
import { colors, radius } from '../../lib/theme';
import { deleteIncome, listIncomes, type Income } from '../../lib/data/incomes';

export function IncomeView() {
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ mode: 'create' } | { mode: 'edit'; income: Income } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Income | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIncomes(await listIncomes());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load income');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const monthlyTotal = incomes.reduce((sum, i) => sum + monthlyFromFrequency(Number(i.amount), i.frequency), 0);

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteIncome(deleteTarget.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDeleteTarget(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete');
      setDeleteTarget(null);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {loading ? (
        <Loading label="Loading income…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : incomes.length === 0 ? (
        <EmptyState title="No income yet" subtitle="Add your salary or other income sources." />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 90 }}>
          <Text style={styles.total}>
            ≈ {formatINR(monthlyTotal)} <Text style={styles.totalLabel}>per month</Text>
          </Text>
          {incomes.map((income) => (
            <Pressable
              key={income.id}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={() => setSheet({ mode: 'edit', income })}
              onLongPress={() => setDeleteTarget(income)}
              delayLongPress={350}
            >
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {income.source}
                  </Text>
                  {income.is_primary ? <View style={styles.badge}>
                    <Text style={styles.badgeText}>Primary</Text>
                  </View> : null}
                </View>
                <Text style={styles.rowSub}>
                  {formatINR(Number(income.amount))} · {FREQUENCY_LABELS[income.frequency] ?? income.frequency}
                </Text>
              </View>
              <Text style={styles.rowAmount}>≈ {formatINR(monthlyFromFrequency(Number(income.amount), income.frequency))}/mo</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setSheet({ mode: 'create' });
        }}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>

      <IncomeForm
        visible={sheet !== null}
        initial={sheet?.mode === 'edit' ? sheet.income : null}
        onClose={() => setSheet(null)}
        onSaved={load}
      />

      <ConfirmDelete
        visible={deleteTarget !== null}
        title="Delete income?"
        message={deleteTarget ? `${deleteTarget.source} — ${formatINR(Number(deleteTarget.amount))}` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 12 },
  totalLabel: { fontSize: 13, fontWeight: '600', color: colors.muted },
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
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text, flexShrink: 1 },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  rowAmount: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  badge: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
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
