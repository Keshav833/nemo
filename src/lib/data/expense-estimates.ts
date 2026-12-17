// Data access for the `expense_estimates` table.
// These are the monthly spending estimates collected during onboarding —
// used on the dashboard only when the user has no real transactions yet.
//
// NOTE: the exact column names weren't in the repo, so we select('*') and
// accept the amount under any of the likely names. Adjust `pickAmount` if
// your schema uses something else.
import { supabase } from '../supabase';
import { uid, unwrap } from './common';

export interface ExpenseEstimate {
  category: string;
  amount: number; // monthly estimate in ₹
}

function pickAmount(row: Record<string, unknown>): number {
  for (const key of ['amount', 'monthly_amount', 'estimated_amount', 'estimate']) {
    const v = row[key];
    if (typeof v === 'number' && v > 0) return v;
    if (typeof v === 'string' && Number(v) > 0) return Number(v);
  }
  return 0;
}

export async function listExpenseEstimates(): Promise<ExpenseEstimate[]> {
  const user_id = await uid();
  const rows = unwrap(
    await supabase.from('expense_estimates').select('*').eq('user_id', user_id)
  ) as unknown as Record<string, unknown>[];

  return rows
    .map((row) => ({
      category: String(row.category ?? 'other'),
      amount: pickAmount(row),
    }))
    .filter((e) => e.amount > 0);
}
