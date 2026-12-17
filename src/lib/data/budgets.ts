// Data access for the `budgets` table.
// `month` is always the first day of the month (a Postgres `date`).
import { supabase } from '../supabase';
import { uid, unwrap } from './common';

export interface Budget {
  id: string;
  user_id: string;
  month: string; // YYYY-MM-01
  category: string; // 'overall' or an expense category
  amount: number;
}

// List all budgets for a "YYYY-MM" month (overall + per-category rows).
export async function listBudgets(month: string): Promise<Budget[]> {
  return unwrap(
    await supabase.from('budgets').select('*').eq('month', `${month}-01`)
  ) as unknown as Budget[];
}

// Create or update a budget. The unique key is (user_id, month, category),
// so upsert handles both "set for the first time" and "edit".
export async function upsertBudget(month: string, category: string, amount: number): Promise<Budget> {
  const user_id = await uid();
  return unwrap(
    await supabase
      .from('budgets')
      .upsert(
        { user_id, month: `${month}-01`, category, amount },
        { onConflict: 'user_id,month,category' }
      )
      .select()
      .single()
  ) as unknown as Budget;
}

export async function deleteBudget(id: string): Promise<void> {
  unwrap(await supabase.from('budgets').delete().eq('id', id));
}
