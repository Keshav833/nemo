// Data access + types for the conversational onboarding flow.
// Reads/writes the profiles onboarding columns, incomes and
// expense_estimates described in the onboarding spec. All writes are
// per-step so progress survives app restarts (profiles.onboarding_step).
import { supabase } from '../supabase';
import type { Frequency } from '../money';
import { parseAmount } from '../money';
import { uid, unwrap } from './common';

// ---------- option vocabularies (stored as text in profiles) ----------
export const AGE_RANGES = ['18-24', '25-34', '35-44', '45-54', '55+'] as const;
export const EMPLOYMENTS = ['employed', 'self_employed', 'student', 'between_roles'] as const;
export type Employment = (typeof EMPLOYMENTS)[number];

export const GOAL_OPTIONS = [
  { key: 'build_savings', label: 'Build savings', icon: 'shield-outline' as const, sub: 'A cushion you can count on' },
  { key: 'manage_spending', label: 'Manage spending', icon: 'pie-chart-outline' as const, sub: 'See where the month goes' },
  { key: 'reduce_debt', label: 'Reduce debt', icon: 'card-outline' as const, sub: 'Make a clear payoff plan' },
  { key: 'big_purchase', label: 'A big purchase', icon: 'key-outline' as const, sub: 'Home, vehicle, or trip' },
  { key: 'cut_spending', label: 'Cut unnecessary spending', icon: 'cut-outline' as const, sub: 'Find and remove the leaks' },
  { key: 'wellness', label: 'Improve overall wellness', icon: 'fitness-outline' as const, sub: 'Feel better about money overall' },
] as const;

export const CHALLENGE_OPTIONS = [
  { key: 'cant_save', label: "I can't save consistently" },
  { key: 'overspend', label: 'I spend more than I planned' },
  { key: 'dont_know_split', label: "I don't know how to split my income" },
  { key: 'too_many_payments', label: 'Too many payments at once' },
  { key: 'no_plan', label: 'I have no clear plan' },
] as const;

// ---------- in-memory form (all user input as typed) ----------
export interface IncomeDraft {
  source: string;
  amount: string; // raw text; '' = not provided
  frequency: Frequency;
}

export interface OnboardingForm {
  name: string;
  ageRange: string | null;
  employment: Employment | null;
  occupation: string;
  incomes: IncomeDraft[];
  expenses: Partial<Record<string, string>>; // category -> monthly amount text
  savings: string;
  totalDebt: string;
  monthlyDebt: string;
  goals: string[];
  challenges: string[];
}

export const EMPTY_FORM: OnboardingForm = {
  name: '',
  ageRange: null,
  employment: null,
  occupation: '',
  incomes: [{ source: '', amount: '', frequency: 'monthly' }],
  expenses: {},
  savings: '',
  totalDebt: '',
  monthlyDebt: '',
  goals: [],
  challenges: [],
};

export type OnboardingStepId =
  | 'welcome' | 'about' | 'work' | 'income' | 'spending'
  | 'savings' | 'goals' | 'hardpart' | 'summary';

export interface LoadedOnboarding {
  form: OnboardingForm;
  step: OnboardingStepId;
  mode: 'questions' | 'statement' | null;
  completed: boolean;
  firstName: string;
}

// ---------- small row readers (columns may be absent on older schemas) ----------
type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const numStr = (v: unknown): string => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

// ---------- load ----------
export async function loadOnboarding(): Promise<LoadedOnboarding> {
  const userId = await uid();
  const [profileRes, incomesRes, estimatesRes, authRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('incomes').select('*').eq('user_id', userId),
    supabase.from('expense_estimates').select('*').eq('user_id', userId),
    supabase.auth.getUser(),
  ]);
  unwrap(profileRes);
  unwrap(incomesRes);
  unwrap(estimatesRes);

  const p = (profileRes.data ?? {}) as Row;
  const metaName = authRes.data.user?.user_metadata?.name;

  const form: OnboardingForm = {
    ...EMPTY_FORM,
    name: str(p.name) ?? (typeof metaName === 'string' ? metaName.trim() : ''),
    ageRange: str(p.age_range),
    employment: (str(p.employment_status) as Employment | null) ?? null,
    occupation: str(p.occupation) ?? '',
    savings: numStr(p.current_savings),
    totalDebt: numStr(p.total_debt),
    monthlyDebt: numStr(p.monthly_debt_payment),
    goals: strArr(p.goals),
    challenges: strArr(p.challenges),
    incomes: [],
    expenses: {},
  };

  const incomeRows = (incomesRes.data ?? []) as Row[];
  if (incomeRows.length > 0) {
    form.incomes = incomeRows.map((r) => ({
      source: str(r.source) ?? '',
      amount: numStr(r.amount),
      frequency: (str(r.frequency) as Frequency | null) ?? 'monthly',
    }));
  }

  for (const r of (estimatesRes.data ?? []) as Row[]) {
    const cat = str(r.category);
    const amt = numStr(r.amount) || numStr(r.monthly_amount) || numStr(r.estimated_amount);
    if (cat && amt) form.expenses[cat] = amt;
  }

  const stepRaw = str(p.onboarding_step) as OnboardingStepId | null;
  const step =
    stepRaw &&
    ['welcome', 'about', 'work', 'income', 'spending', 'savings', 'goals', 'hardpart', 'summary'].includes(stepRaw)
      ? stepRaw
      : 'welcome';

  return {
    form,
    step,
    mode: (str(p.onboarding_mode) as 'questions' | 'statement' | null) ?? null,
    completed: p.onboarding_completed === true,
    firstName: form.name.split(' ')[0] || 'there',
  };
}

// ---------- writes ----------
async function patchProfile(patch: Row): Promise<void> {
  const userId = await uid();
  // upsert so a missing profile row (trigger lag) doesn't silently drop writes
  unwrap(await supabase.from('profiles').upsert({ id: userId, ...patch }, { onConflict: 'id' }));
}

export function amountOrNull(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = parseAmount(t);
  return n != null && n >= 0 ? n : null;
}

// True when every non-empty numeric field parses to a non-negative number.
export function formIsValid(form: OnboardingForm): boolean {
  const nums = [form.savings, form.totalDebt, form.monthlyDebt, ...form.incomes.map((i) => i.amount), ...Object.values(form.expenses)];
  return nums.every((t) => !t || !t.trim() || amountOrNull(t) != null);
}

export async function saveAboutStep(form: OnboardingForm): Promise<void> {
  await patchProfile({
    name: form.name.trim() || null,
    age_range: form.ageRange,
    onboarding_step: 'work',
  });
}

export async function saveWorkStep(form: OnboardingForm): Promise<void> {
  await patchProfile({
    employment_status: form.employment,
    occupation: form.employment === 'employed' || form.employment === 'self_employed' ? form.occupation.trim() || null : null,
    onboarding_step: 'income',
  });
}

export async function saveIncomeStep(form: OnboardingForm): Promise<void> {
  const userId = await uid();
  // Replace onboarding-entered incomes wholesale — incomes entered here are
  // the user's declared sources; manual Money-tab edits happen post-onboarding.
  unwrap(await supabase.from('incomes').delete().eq('user_id', userId));
  const rows = form.incomes
    .map((i, idx) => ({ i, amt: amountOrNull(i.amount) }))
    .filter((x): x is { i: IncomeDraft; amt: number } => x.amt != null)
    .map(({ i, amt }, idx) => ({
      user_id: userId,
      source: i.source.trim() || (idx === 0 ? 'Primary income' : 'Other income'),
      amount: amt,
      frequency: i.frequency,
      is_primary: idx === 0,
    }));
  if (rows.length > 0) unwrap(await supabase.from('incomes').insert(rows));
  await patchProfile({ onboarding_step: 'spending' });
}

export async function saveSpendingStep(form: OnboardingForm): Promise<void> {
  const userId = await uid();
  unwrap(await supabase.from('expense_estimates').delete().eq('user_id', userId));
  const rows = Object.entries(form.expenses)
    .map(([category, text]) => ({ category, amount: amountOrNull(text ?? '') }))
    .filter((r): r is { category: string; amount: number } => r.amount != null && r.amount > 0)
    .map((r) => ({ user_id: userId, category: r.category, amount: r.amount }));
  if (rows.length > 0) unwrap(await supabase.from('expense_estimates').insert(rows));
  await patchProfile({ onboarding_step: 'savings' });
}

export async function saveSavingsStep(form: OnboardingForm): Promise<void> {
  await patchProfile({
    current_savings: amountOrNull(form.savings),
    total_debt: amountOrNull(form.totalDebt),
    monthly_debt_payment: amountOrNull(form.monthlyDebt),
    onboarding_step: 'goals',
  });
}

export async function saveGoalsStep(form: OnboardingForm): Promise<void> {
  await patchProfile({ goals: form.goals, onboarding_step: 'hardpart' });
}

export async function saveHardPartStep(form: OnboardingForm): Promise<void> {
  await patchProfile({ challenges: form.challenges, onboarding_step: 'summary' });
}

export async function setOnboardingStep(step: OnboardingStepId): Promise<void> {
  await patchProfile({ onboarding_step: step });
}

export async function setOnboardingMode(mode: 'questions' | 'statement'): Promise<void> {
  await patchProfile({ onboarding_mode: mode });
}

export async function completeOnboarding(): Promise<void> {
  await patchProfile({ onboarding_completed: true });
}
