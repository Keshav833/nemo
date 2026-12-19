// Budgets segment: overall + per-category monthly budgets for the selected
// month. Spent comes from expense transactions; bars turn amber at 80%,
// red when over. The month navigator lives in the screen's gradient header.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ErrorState, Loading } from '../feedback';
import { ProgressBar } from '../ProgressBar';
import { BudgetForm } from './BudgetForm';
import { EXPENSE_CATEGORIES, CATEGORY_LABELS } from '../../lib/categories';
import { formatINR } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';
import { listBudgets, type Budget } from '../../lib/data/budgets';
import { listExpenses } from '../../lib/data/transactions';
import { useDataVersionReload } from '../../lib/data-version';

interface BudgetRow {
  category: string; // 'overall' or a category key
  label: string;
  budget: number | null; // null = not set yet
  spent: number;
  budgetId?: string;
}

const CARD = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: colors.border,
  padding: space.lg,
} as const;

function statusColor(ratio: number) {
  if (ratio >= 1) return colors.dangerText;
  if (ratio >= 0.8) return colors.warningText;
  return colors.primaryText;
}

export function BudgetsView({ month }: { month: string }) {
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
  useDataVersionReload(load);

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

  const openEditor = (row: BudgetRow) => {
    Haptics.selectionAsync();
    const b = budgets.find((x) => x.category === row.category) ?? null;
    setEditing({ category: row.category, existing: b });
  };

  return (
    <View style={{ flex: 1 }}>
      {loading ? (
        <Loading label="Loading budgets…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: space.sm }}>
          {rows.map((row, i) => {
            const isOverall = row.category === 'overall';
            const ratio = row.budget && row.budget > 0 ? row.spent / row.budget : 0;
            const remaining = row.budget != null ? row.budget - row.spent : null;
            return (
              <Pressable
                key={row.category}
                style={({ pressed }) => [CARD, pressed && { opacity: 0.8 }]}
                onPress={() => openEditor(row)}
              >
                {row.budget != null ? (
                  <>
                    <View style={styles.cardTop}>
                      <Text style={isOverall ? styles.cardTitleLg : styles.cardTitle}>{row.label}</Text>
                      <Text style={[styles.status, { color: statusColor(ratio) }]}>
                        {remaining! >= 0
                          ? `${formatINR(remaining!)} left`
                          : `${formatINR(-remaining!)} over budget`}
                      </Text>
                    </View>
                    <Text style={styles.amounts}>
                      {formatINR(row.spent)} / {formatINR(row.budget)}
                    </Text>
                    <ProgressBar ratio={ratio} />
                  </>
                ) : (
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={isOverall ? styles.cardTitleLg : styles.cardTitle}>{row.label}</Text>
                      <Text style={styles.amounts}>{formatINR(row.spent)} spent</Text>
                    </View>
                    <Text style={styles.setHint}>Tap to set a budget</Text>
                  </View>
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
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  cardTitle: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  cardTitleLg: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  status: { fontFamily: fonts.label, fontSize: 11, flexShrink: 0 },
  amounts: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  setHint: { fontFamily: fonts.label, fontSize: 11, color: colors.primaryText },
});
