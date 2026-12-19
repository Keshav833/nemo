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
import { colors, fonts, radius, space } from '../../lib/theme';
import { deleteIncome, listIncomes, type Income } from '../../lib/data/incomes';
import { useDataVersionReload } from '../../lib/data-version';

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
  useDataVersionReload(load);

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
        <EmptyState title="No income yet" subtitle="Add your salary or other income sources.">
          <Pressable
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSheet({ mode: 'create' });
            }}
          >
            <Text style={styles.addBtnText}>Add income</Text>
          </Pressable>
        </EmptyState>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 96, gap: space.md }}>
          <View style={styles.totalRow}>
            <Text style={styles.total}>≈ {formatINR(monthlyTotal)}</Text>
            <Text style={styles.totalHint}>per month</Text>
          </View>
          <View style={styles.card}>
            {incomes.map((income, i) => (
              <Pressable
                key={income.id}
                style={({ pressed }) => [styles.rowWrap, i > 0 && styles.rowBorder, pressed && { opacity: 0.7 }]}
                onPress={() => setSheet({ mode: 'edit', income })}
                onLongPress={() => setDeleteTarget(income)}
                delayLongPress={350}
              >
                <View style={{ flex: 1, gap: space.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {income.source}
                    </Text>
                    {income.is_primary ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>Primary</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.rowSub}>
                    {formatINR(Number(income.amount))} · {FREQUENCY_LABELS[income.frequency] ?? income.frequency}
                  </Text>
                </View>
                <Text style={styles.rowAmount}>≈ {formatINR(monthlyFromFrequency(Number(income.amount), income.frequency))}/mo</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setSheet({ mode: 'create' });
        }}
      >
        <Ionicons name="add" size={26} color={colors.onPrimary} />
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
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  total: { fontFamily: fonts.headline, fontSize: 20, lineHeight: 26, color: colors.text },
  totalHint: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowTitle: { fontFamily: fonts.label, fontSize: 15, color: colors.text, flexShrink: 1 },
  rowSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  rowAmount: { fontFamily: fonts.label, fontSize: 15, color: colors.primaryText },
  badge: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  badgeText: { color: colors.primaryTintText, fontFamily: fonts.label, fontSize: 11 },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    marginTop: space.lg,
  },
  addBtnText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 15 },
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
