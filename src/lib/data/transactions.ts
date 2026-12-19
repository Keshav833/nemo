// Data access for the `transactions` table (type 'expense' and 'income' rows).
import { supabase } from '../supabase';
import { monthRange } from '../money';
import { uid, unwrap } from './common';

export type TransactionType = 'income' | 'expense';
export type TransactionSource = 'manual' | 'statement';

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  category: string | null;
  description: string | null;
  occurred_on: string; // YYYY-MM-DD
  source: TransactionSource;
  is_confirmed: boolean;
  statement_id?: string | null;
}

// List expense transactions inside a "YYYY-MM" month, newest first.
// Pass a category to filter (used by the category chips on the Expenses tab).
export async function listExpenses(month: string, category?: string): Promise<Transaction[]> {
  const { start, end } = monthRange(month);
  let query = supabase
    .from('transactions')
    .select('*')
    .eq('type', 'expense')
    .eq('is_confirmed', true) // unconfirmed statement imports stay invisible
    .gte('occurred_on', start)
    .lte('occurred_on', end)
    .order('occurred_on', { ascending: false });
  if (category) query = query.eq('category', category);
  return unwrap(await query) as unknown as Transaction[];
}

export interface ExpenseInput {
  amount: number;
  category: string;
  description?: string;
  occurred_on: string; // YYYY-MM-DD
}

export async function createExpense(input: ExpenseInput): Promise<Transaction> {
  const user_id = await uid();
  return unwrap(
    await supabase
      .from('transactions')
      .insert({
        user_id,
        type: 'expense',
        source: 'manual',
        is_confirmed: true, // manual entries are trusted immediately
        amount: input.amount,
        category: input.category,
        description: input.description?.trim() || null,
        occurred_on: input.occurred_on,
      })
      .select()
      .single()
  ) as unknown as Transaction;
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<Transaction> {
  return unwrap(
    await supabase
      .from('transactions')
      .update({
        amount: input.amount,
        category: input.category,
        description: input.description?.trim() || null,
        occurred_on: input.occurred_on,
      })
      .eq('id', id)
      .select()
      .single()
  ) as unknown as Transaction;
}

export async function deleteExpense(id: string): Promise<void> {
  unwrap(await supabase.from('transactions').delete().eq('id', id));
}

// Latest transactions of BOTH types (income shown green, expense normal) —
// used by the dashboard "Recent" section.
export async function listRecentTransactions(limit = 5): Promise<Transaction[]> {
  return unwrap(
    await supabase
      .from('transactions')
      .select('*')
      .eq('is_confirmed', true)
      .order('occurred_on', { ascending: false })
      .limit(limit)
  ) as unknown as Transaction[];
}
