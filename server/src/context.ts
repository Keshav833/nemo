// Builds the FINANCIAL_DATA block for Nemo's system prompt.
// ALL numbers are computed here in code — the LLM never does math itself.
// Pure helpers at the bottom are unit-tested in context.test.ts.
import type { SupabaseClient } from '@supabase/supabase-js';

export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'annual' | 'irregular';

const TIMEZONE = 'Asia/Kolkata';

// ---------- pure helpers (tested) ----------

export function monthlyFromFrequency(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case 'weekly':
      return (amount * 52) / 12;
    case 'biweekly':
      return (amount * 26) / 12;
    case 'annual':
      return amount / 12;
    case 'monthly':
    case 'irregular':
    default:
      return amount;
  }
}

export function sumByCategory(rows: { category: string | null; amount: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const key = r.category ?? 'other';
    map.set(key, (map.get(key) ?? 0) + r.amount);
  }
  return map;
}

export interface BudgetLike {
  category: string;
  amount: number;
}

export interface CategoryBudgetStatus {
  category: string;
  budget: number;
  spent: number;
  remaining: number;
  pct_used: number | null; // null when budget is 0
}

export function budgetStatus(budget: number, spent: number): CategoryBudgetStatus | null {
  return {
    category: 'overall',
    budget,
    spent,
    remaining: budget - spent,
    pct_used: budget > 0 ? Math.round((spent / budget) * 100) : null,
  };
}

export function categoryBudgetStatus(category: string, budget: number, spent: number): CategoryBudgetStatus {
  return {
    category,
    budget,
    spent,
    remaining: budget - spent,
    pct_used: budget > 0 ? Math.round((spent / budget) * 100) : null,
  };
}

export function topCategories(map: Map<string, number>, n = 3): { category: string; amount: number }[] {
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount: round2(amount) }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, n);
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ---------- date helpers ----------

// Today's date in Asia/Kolkata as { iso: 'YYYY-MM-DD', month: 'YYYY-MM' }
export function istToday(): { iso: string; month: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const iso = `${get('year')}-${get('month')}-${get('day')}`;
  return { iso, month: iso.slice(0, 7) };
}

export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}` };
}

// ---------- row types (tolerant — select('*') where columns vary) ----------

type Row = Record<string, unknown>;

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

// expense_estimates column name varies across schema versions — accept the
// same candidates the app's data layer does.
function estimateAmount(row: Row): number {
  for (const key of ['amount', 'monthly_amount', 'estimated_amount', 'estimate']) {
    const n = num(row[key]);
    if (n > 0) return n;
  }
  return 0;
}

// profiles may carry debt fields from onboarding under several names.
function profileNumber(profile: Row | null, keys: string[]): number | null {
  if (!profile) return null;
  for (const k of keys) {
    const n = num(profile[k]);
    if (n > 0 || profile[k] === 0) return n;
  }
  return null;
}

async function fetchAll(
  supabase: SupabaseClient,
  table: string,
  userId: string,
  keyColumn: string,
  build: (q: any) => any
): Promise<Row[]> {
  // Small tables for one user — a single page is plenty, but loop just in case.
  const out: Row[] = [];
  let from = 0;
  const page = 1000;
  for (;;) {
    const { data, error } = await build(supabase.from(table).select('*').eq(keyColumn, userId).range(from, from + page - 1));
    if (error) throw new Error(`${table}: ${error.message}`);
    const rows = (data ?? []) as Row[];
    out.push(...rows);
    if (rows.length < page) break;
    from += page;
  }
  return out;
}

// ---------- main builder ----------

export interface FinancialData {
  as_of: string;
  currency: 'INR';
  timezone: typeof TIMEZONE;
  period_month: string;
  profile: {
    name: string | null;
    current_savings: number | null; // ACTUAL
    total_debt: number | null; // ACTUAL/declared
    monthly_debt_payment: number | null; // declared
  };
  income: {
    basis: 'estimated'; // normalised from income sources — not actual deposits
    monthly_total: number;
    sources: { source: string | null; amount: number; frequency: string; monthly: number }[];
  };
  spending: {
    basis: 'actual'; // confirmed transactions only
    total: number;
    transaction_count: number;
    by_category: { category: string; amount: number }[];
    top_3_categories: { category: string; amount: number }[];
    subscriptions_total: number;
    recent_transactions: {
      date: string | null;
      type: string | null;
      category: string | null;
      description: string | null;
      amount: number;
    }[];
  };
  budget: {
    overall: { budget: number; spent: number; remaining: number; pct_used: number | null } | null;
    categories: { category: string; budget: number; spent: number; remaining: number; pct_used: number | null }[];
  };
  goals: { title: string; saved: number; target: number; percent: number; achieved: boolean }[];
  missing: string[];
}

export async function buildFinancialData(supabase: SupabaseClient, userId: string): Promise<FinancialData> {
  const { iso: asOf, month } = istToday();
  const { start, end } = monthRange(month);

  const [profiles, incomes, estimates, transactions, budgets, goals] = await Promise.all([
    // profiles PK is `id` = auth user id (no user_id column); all other tables use user_id
    fetchAll(supabase, 'profiles', userId, 'id', (q) => q.limit(1)),
    fetchAll(supabase, 'incomes', userId, 'user_id', (q) => q),
    fetchAll(supabase, 'expense_estimates', userId, 'user_id', (q) => q),
    // all transactions for the user; month filtering + "recent" happen below
    fetchAll(supabase, 'transactions', userId, 'user_id', (q) => q.order('occurred_on', { ascending: false })),
    fetchAll(supabase, 'budgets', userId, 'user_id', (q) => q.eq('month', `${month}-01`)),
    fetchAll(supabase, 'savings_goals', userId, 'user_id', (q) => q),
  ]);

  const profile = profiles[0] ?? null;

  // --- income (ESTIMATED: normalised recurring sources) ---
  const incomeSources = incomes.map((i) => {
    const amount = num(i.amount);
    const frequency = (str(i.frequency) ?? 'monthly') as Frequency;
    return {
      source: str(i.source),
      amount: round2(amount),
      frequency,
      monthly: round2(monthlyFromFrequency(amount, frequency)),
    };
  });
  const incomeMonthly = round2(incomeSources.reduce((s, i) => s + i.monthly, 0));

  // --- spending (ACTUAL: confirmed transactions this month) ---
  const monthTx = transactions.filter(
    (t) => str(t.type) === 'expense' && t.is_confirmed === true && str(t.occurred_on) && (str(t.occurred_on) as string) >= start && (str(t.occurred_on) as string) <= end
  );
  const monthExpenses = monthTx.map((t) => ({ category: str(t.category), amount: num(t.amount) }));
  const spentByCat = sumByCategory(monthExpenses);
  const spent = round2([...spentByCat.values()].reduce((a, b) => a + b, 0));
  const subscriptionsTotal = round2(spentByCat.get('subscriptions') ?? 0);

  // 10 most recent CONFIRMED transactions (any month, both types) —
  // unconfirmed statement imports must never leak into chat context.
  const recent = transactions
    .filter((t) => t.is_confirmed === true)
    .slice()
    .sort((a, b) => String(b.occurred_on ?? '').localeCompare(String(a.occurred_on ?? '')))
    .slice(0, 10)
    .map((t) => ({
      date: str(t.occurred_on),
      type: str(t.type),
      category: str(t.category),
      description: str(t.description),
      amount: round2(num(t.amount)),
    }));

  // --- budgets ---
  const overallRow = budgets.find((b) => str(b.category) === 'overall');
  const overallBudget = overallRow ? num(overallRow.amount) : null;
  const categoryBudgets = budgets
    .filter((b) => str(b.category) !== 'overall')
    .map((b) => {
      const cat = str(b.category) ?? 'other';
      return categoryBudgetStatus(cat, num(b.amount), spentByCat.get(cat) ?? 0);
    });

  // --- goals ---
  const goalList = goals.map((g) => {
    const target = num(g.target_amount);
    const saved = num(g.saved_amount);
    return {
      title: str(g.title) ?? 'Goal',
      saved: round2(saved),
      target: round2(target),
      percent: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0,
      achieved: !!g.achieved_at || (target > 0 && saved >= target),
    };
  });

  // --- missing-data flags (so Nemo knows what it can't answer) ---
  const missing: string[] = [];
  if (incomeSources.length === 0) missing.push('no income sources added');
  if (monthTx.length === 0) missing.push('no transactions recorded this month');
  if (estimates.length > 0 && monthTx.length === 0) missing.push('spending figures are onboarding estimates, not actuals');
  if (overallBudget == null) missing.push('no overall budget set for this month');
  if (categoryBudgets.length === 0) missing.push('no per-category budgets set');
  if (goalList.length === 0) missing.push('no savings goals set');
  if (profileNumber(profile, ['total_debt', 'debt_amount', 'debt']) == null) missing.push('no debt information provided');

  const data: FinancialData = {
    as_of: asOf,
    currency: 'INR',
    timezone: TIMEZONE,
    period_month: month,
    profile: {
      name: str(profile?.name),
      current_savings: profileNumber(profile, ['current_savings']),
      total_debt: profileNumber(profile, ['total_debt', 'debt_amount', 'debt']),
      monthly_debt_payment: profileNumber(profile, ['monthly_debt_payment', 'debt_payment_monthly']),
    },
    income: { basis: 'estimated', monthly_total: incomeMonthly, sources: incomeSources },
    spending: {
      basis: 'actual',
      total: spent,
      transaction_count: monthTx.length,
      by_category: [...spentByCat.entries()]
        .map(([category, amount]) => ({ category, amount: round2(amount) }))
        .sort((a, b) => b.amount - a.amount),
      top_3_categories: topCategories(spentByCat, 3),
      subscriptions_total: subscriptionsTotal,
      recent_transactions: recent,
    },
    budget: {
      overall: overallBudget != null ? (budgetStatus(overallBudget, spent) ?? null) : null,
      categories: categoryBudgets,
    },
    goals: goalList,
    missing,
  };

  // estimated spending breakdown when there are no real transactions
  if (monthTx.length === 0 && estimates.length > 0) {
    const estMap = new Map<string, number>();
    for (const e of estimates) {
      const cat = str(e.category) ?? 'other';
      const amt = estimateAmount(e);
      if (amt > 0) estMap.set(cat, (estMap.get(cat) ?? 0) + amt);
    }
    data.spending.by_category = [...estMap.entries()]
      .map(([category, amount]) => ({ category, amount: round2(amount) }))
      .sort((a, b) => b.amount - a.amount);
    data.spending.total = round2([...estMap.values()].reduce((a, b) => a + b, 0));
    data.spending.top_3_categories = topCategories(estMap, 3);
    data.spending.subscriptions_total = round2(estMap.get('subscriptions') ?? 0);
    (data.spending as Row).basis_detail = 'estimated_from_onboarding';
  }

  return data;
}
