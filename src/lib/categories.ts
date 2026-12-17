// Shared constants for the Money tab: expense categories and income frequencies.
// Values must match the check constraints / text values in the database schema.

export const EXPENSE_CATEGORIES = [
  'housing',
  'groceries',
  'transport',
  'utilities',
  'shopping',
  'entertainment',
  'subscriptions',
  'healthcare',
  'debt',
  'other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'annual', 'irregular'] as const;

export type IncomeFrequency = (typeof FREQUENCIES)[number];

// Human-friendly labels for chips and rows
export const CATEGORY_LABELS: Record<string, string> = {
  housing: 'Housing',
  groceries: 'Groceries',
  transport: 'Transport',
  utilities: 'Utilities',
  shopping: 'Shopping',
  entertainment: 'Entertainment',
  subscriptions: 'Subscriptions',
  healthcare: 'Healthcare',
  debt: 'Debt',
  other: 'Other',
};

export const FREQUENCY_LABELS: Record<string, string> = {
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  monthly: 'Monthly',
  annual: 'Yearly',
  irregular: 'Irregular',
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}
