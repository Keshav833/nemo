// Budgets segment: overall + per-category monthly budgets for the selected month.
// Spent comes from expense transactions; bars turn amber at 80%, red when over.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ErrorState, Loading } from '../feedback';
import { ProgressBar } from '../ProgressBar';
import { MonthNav } from './MonthNav';
import { BudgetForm } from './BudgetForm';
import { EXPENSE_CATEGORIES, CATEGORY_LABELS } from '../../lib/categories';
import { formatINR } from '../../lib/money';
import { colors, radius } from '../../lib/theme';
import { listBudgets, type Budget } from '../../lib/data/budgets';
import { listExpenses } from '../../lib/data/transactions';

interface BudgetRow {
  category: string; // 'overall' or a category key
  label: string;
  budget: number | null; // null = not set yet
  spent: number;
  budgetId?: string;
}

export function BudgetsView({ month, onMonthChange }: { month: string; onMonthChange: (m: string) => void }) {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spentByCategory, setSpentByCategory] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ category: string; existing: Budget | null } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [budgetRows, expenses] = await Promise.all([listBudgets(month), listExpenses(month)]);
      setBudgets(budgetRows);
      // Sum expenses per category; 'overall' is just the grand total
      const spent: Record<string, number> = {};
      let total = 0;
      for (const tx of expenses) {
        const amt = Number(tx.amount);
        total += amt;
        const key = tx.category ?? 'other';
        spent[key] = (spent[key] ?? 0) + amt;
      }
      spent['overall'] = total;
      setSpentByCategory(spent);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load budgets');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  // Build one row per category plus the overall row
  const rows = useMemo<BudgetRow[]>(() => {
    const byCategory = new Map(budgets.map((b) => [b.category, b]));
    const make = (category: string, label: string): BudgetRow => {
      const b = byCategory.get(category);
      return {
        category,
        label,
        budget: b ? Number(b.amount) : null,
        spent: spentByCategory[category] ?? 0,
        budgetId: b?.id,
      };
    };
    return [
      make('overall', 'Overall'),
      ...EXPENSE_CATEGORIES.map((c) => make(c, CATEGORY_LABELS[c])),
    ];
  }, [budgets, spentByCategory]);

  return (
    <View style={{ flex: 1 }}>
      <MonthNav month={month} onChange={onMonthChange} />

      {loading ? (
        <Loading label="Loading budgets…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          {rows.map((row) => {
            const ratio = row.budget && row.budget > 0 ? row.spent / row.budget : 0;
            const remaining = row.budget != null ? row.budget - row.spent : null;
            return (
              <Pressable
                key={row.category}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
                onPress={() => {
                  Haptics.selectionAsync();
                  const b = budgets.find((x) => x.category === row.category) ?? null;
                  setEditing({ category: row.category, existing: b });
                }}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{row.label}</Text>
                  <Text style={styles.cardAmounts}>
                    {row.budget != null ? (
                      <>
                        <Text style={{ color: colors.text }}>{formatINR(row.spent)}</Text>
                        <Text style={{ color: colors.muted }}> / {formatINR(row.budget)}</Text>
                      </>
                    ) : (
                      <Text style={{ color: colors.muted }}>{formatINR(row.spent)} spent</Text>
                    )}
                  </Text>
                </View>

                {row.budget != null ? (
                  <>
                    <ProgressBar ratio={ratio} />
                    <Text style={[styles.remaining, remaining != null && remaining < 0 && { color: colors.danger }]}>
                      {remaining != null && remaining >= 0
                        ? `${formatINR(remaining)} left`
                        : remaining != null
                          ? `${formatINR(-remaining!)} over budget`
                          : ''}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.setHint}>Tap to set a budget</Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <BudgetForm
        visible={editing !== null}
        month={month}
        category={editing?.category ?? 'overall'}
        existing={editing?.existing ?? null}
        onClose={() => setEditing(null)}
        onSaved={load}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  cardAmounts: { fontSize: 13, fontWeight: '600' },
  remaining: { fontSize: 12, color: colors.muted, marginTop: 6 },
  setHint: { fontSize: 12, color: colors.primaryDark, fontWeight: '600' },
});
