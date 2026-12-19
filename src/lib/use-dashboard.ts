// Dashboard data hook: fetches everything the Home tab needs in parallel,
// then derives stats, Nemo's mood/message, and computed insights.
// All numbers come from real data — missing data shows as null -> "—" in UI.
import { useCallback, useEffect, useState } from 'react';
import type { Mood } from '../components/Nemo';
import { supabase } from './supabase';
import { currentMonth, formatINR, monthlyFromFrequency } from './money';
import { categoryLabel } from './categories';
import { getProfile, type Profile } from './data/profiles';
import { listExpenseEstimates, type ExpenseEstimate } from './data/expense-estimates';
import { listExpenses, listRecentTransactions, type Transaction } from './data/transactions';
import { listIncomes } from './data/incomes';
import { listBudgets, type Budget } from './data/budgets';
import { listGoals, type SavingsGoal } from './data/goals';
import { useDataVersionReload } from './data-version';

export interface CategorySlice {
  category: string;
  label: string;
  amount: number;
}

export interface BudgetStatus {
  category: string;
  label: string;
  budget: number;
  spent: number;
  ratio: number; // spent / budget (can exceed 1)
}

export interface Insight {
  id: string;
  title: string;
  body: string;
}

export interface DashboardData {
  userId: string | null;
  onboardingCompleted: boolean;
  name: string | null;
  savings: number | null; // ACTUAL (profiles.current_savings)
  incomeMonthly: number; // ESTIMATED (normalised incomes)
  spent: number; // ACTUAL (confirmed expenses this month)
  transactionCount: number;
  available: number; // CALCULATED (income - spent)
  breakdown: CategorySlice[]; // donut slices (actual or estimated)
  breakdownEstimated: boolean; // true = slices come from onboarding estimates
  breakdownTotal: number;
  overallBudget: { amount: number; spent: number; ratio: number } | null;
  topBudgets: BudgetStatus[]; // up to 3 categories nearest/over limit
  goals: SavingsGoal[]; // all goals — UI slices to 3 for display
  recent: Transaction[];
  insights: Insight[];
}

export interface DashboardState {
  loading: boolean;
  error: string | null;
  data: DashboardData | null;
  mood: Mood;
  message: string;
  reload: () => void;
}

const INSIGHT_COUNT = 3;

export function useDashboard(): DashboardState {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const month = currentMonth();
      const [profileRow, incomes, expenses, budgets, goals, recent, estimates] = await Promise.all([
        getProfile(),
        listIncomes(),
        listExpenses(month), // all expense rows; we filter confirmed below
        listBudgets(month),
        listGoals(),
        listRecentTransactions(5),
        listExpenseEstimates(),
      ]);

      // Fall back to the signup metadata name when the profile row has none
      let profile = profileRow;
      if (profile && !profile.name) {
        const { data } = await supabase.auth.getUser();
        const metaName = data.user?.user_metadata?.name;
        if (typeof metaName === 'string' && metaName.trim()) {
          profile = { ...profile, name: metaName.trim() };
        }
      }

      setData(assemble({ profile, incomes, expenses, budgets, goals, recent, estimates, month }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh when data changes elsewhere (e.g. confirming a bank statement)
  useDataVersionReload(load);

  // --- Nemo's mood + one-liner ---
  let mood: Mood = 'happy';
  let message = '';
  if (loading) {
    mood = 'thinking';
    message = 'Let me look at your money…';
  } else if (data) {
    const { spent, incomeMonthly, overallBudget } = data;
    const goalReachedThisMonth = goalsReachedThisMonth(data);
    const overBudget = overallBudget != null && spent > overallBudget.amount;
    const overspending = incomeMonthly > 0 && spent > incomeMonthly;

    if (!overBudget && goalReachedThisMonth) {
      mood = 'celebrating';
      message = "You're under budget and a goal just got reached — nicely done!";
    } else if (overBudget || overspending) {
      mood = 'worried';
      message = overBudget
        ? "You've gone over your overall budget this month."
        : "You're spending more than you earn right now.";
    } else if (overallBudget && overallBudget.amount > 0) {
      const pct = Math.round((spent / overallBudget.amount) * 100);
      message = `You've spent ${pct}% of your budget, nicely on track.`;
    } else if (data.transactionCount === 0) {
      message = 'Add your first expense and I can start spotting patterns.';
    } else {
      message = `${formatINR(spent)} spent this month across ${data.transactionCount} transactions.`;
    }
  }

  return { loading, error, data, mood, message, reload: load };
}

// Did any goal reach its target during the current month?
function goalsReachedThisMonth(data: DashboardData): boolean {
  const month = currentMonth();
  // goals list is capped at 3 for display — check achieved_at on what's loaded
  return data.goals.some((g) => g.achieved_at?.startsWith(month));
}

function assemble(input: {
  profile: Profile | null;
  incomes: { amount: number; frequency: Parameters<typeof monthlyFromFrequency>[1] }[];
  expenses: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  recent: Transaction[];
  estimates: ExpenseEstimate[];
  month: string;
}): DashboardData {
  const { profile, incomes, expenses, budgets, goals, recent, estimates } = input;

  // Only confirmed expenses count toward "actual" spending
  const confirmed = expenses.filter((t) => t.is_confirmed);
  const spent = confirmed.reduce((s, t) => s + Number(t.amount), 0);

  const incomeMonthly = incomes.reduce(
    (s, i) => s + monthlyFromFrequency(Number(i.amount), i.frequency),
    0
  );

  // Donut: real spending by category, or onboarding estimates when there's
  // nothing recorded yet.
  const hasRealSpend = confirmed.length > 0;
  const breakdownMap = new Map<string, number>();
  if (hasRealSpend) {
    for (const tx of confirmed) {
      const key = tx.category ?? 'other';
      breakdownMap.set(key, (breakdownMap.get(key) ?? 0) + Number(tx.amount));
    }
  } else {
    for (const est of estimates) {
      breakdownMap.set(est.category, (breakdownMap.get(est.category) ?? 0) + est.amount);
    }
  }
  const breakdownTotal = [...breakdownMap.values()].reduce((a, b) => a + b, 0);
  const breakdown: CategorySlice[] = [...breakdownMap.entries()]
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => ({ category, label: categoryLabel(category), amount }));

  // Budgets: overall + per-category spend
  const spentByCategory = new Map<string, number>();
  for (const tx of confirmed) {
    const key = tx.category ?? 'other';
    spentByCategory.set(key, (spentByCategory.get(key) ?? 0) + Number(tx.amount));
  }
  const overallRow = budgets.find((b) => b.category === 'overall');
  const overallBudget = overallRow
    ? {
        amount: Number(overallRow.amount),
        spent,
        ratio: Number(overallRow.amount) > 0 ? spent / Number(overallRow.amount) : 0,
      }
    : null;

  const topBudgets: BudgetStatus[] = budgets
    .filter((b) => b.category !== 'overall')
    .map((b) => {
      const budgetAmt = Number(b.amount);
      const catSpent = spentByCategory.get(b.category) ?? 0;
      return {
        category: b.category,
        label: categoryLabel(b.category),
        budget: budgetAmt,
        spent: catSpent,
        ratio: budgetAmt > 0 ? catSpent / budgetAmt : 0,
      };
    })
    // nearest to (or over) the limit first
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3);

  const insights = buildInsights({
    confirmed,
    spent,
    incomeMonthly,
    breakdown,
    budgets: budgets.filter((b) => b.category !== 'overall'),
    spentByCategory,
    available: incomeMonthly - spent,
  });

  return {
    userId: profile?.id ?? null,
    onboardingCompleted: profile?.onboarding_completed === true,
    name: profile?.name ?? null,
    savings: profile?.current_savings != null ? Number(profile.current_savings) : null,
    incomeMonthly,
    spent,
    transactionCount: confirmed.length,
    available: incomeMonthly - spent,
    breakdown,
    breakdownEstimated: !hasRealSpend && estimates.length > 0,
    breakdownTotal,
    overallBudget,
    topBudgets,
    goals,
    recent,
    insights: insights.slice(0, INSIGHT_COUNT),
  };
}

// --- Computed insights (rules only, no AI) ---
function buildInsights(input: {
  confirmed: Transaction[];
  spent: number;
  incomeMonthly: number;
  breakdown: CategorySlice[];
  budgets: Budget[];
  spentByCategory: Map<string, number>;
  available: number;
}): Insight[] {
  const { confirmed, spent, incomeMonthly, breakdown, budgets, spentByCategory, available } = input;
  const out: Insight[] = [];

  // 1. Overspending warning — highest priority
  if (incomeMonthly > 0 && spent > incomeMonthly) {
    out.push({
      id: 'overspend',
      title: "You're spending more than you earn",
      body: `${formatINR(spent - incomeMonthly)} more went out than came in this month.`,
    });
  }

  // 2. Categories over budget (up to 2)
  for (const b of budgets) {
    if (out.filter((i) => i.id.startsWith('over-')).length >= 2) break;
    const spentAmt = spentByCategory.get(b.category) ?? 0;
    const budgetAmt = Number(b.amount);
    if (budgetAmt > 0 && spentAmt > budgetAmt) {
      out.push({
        id: `over-${b.category}`,
        title: `${categoryLabel(b.category)} is over budget`,
        body: `${formatINR(spentAmt - budgetAmt)} beyond its ${formatINR(budgetAmt)} limit.`,
      });
    }
  }

  // 3. Largest expense category
  if (breakdown.length > 0 && spent > 0) {
    const top = breakdown[0];
    const pct = Math.round((top.amount / spent) * 100);
    out.push({
      id: 'top-category',
      title: `${top.label} is your biggest expense`,
      body: `${formatINR(top.amount)} — ${pct}% of what you spent this month.`,
    });
  }

  // 4. Subscription creep
  const subs = confirmed.filter((t) => t.category === 'subscriptions');
  if (subs.length > 0) {
    const subTotal = subs.reduce((s, t) => s + Number(t.amount), 0);
    out.push({
      id: 'subscriptions',
      title: `${subs.length} subscription${subs.length > 1 ? 's' : ''} this month`,
      body: `Totalling ${formatINR(subTotal)}. Worth reviewing what you still use.`,
    });
  }

  // 5. Money left after expenses (only when income is known)
  if (incomeMonthly > 0 && available > 0 && !out.some((i) => i.id === 'overspend')) {
    out.push({
      id: 'remaining',
      title: 'Money left this month',
      body: `${formatINR(available)} remains after your recorded expenses.`,
    });
  }

  return out;
}
