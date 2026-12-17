// Data access for the `incomes` table (recurring income sources).
import { supabase } from '../supabase';
import type { Frequency } from '../money';
import { uid, unwrap } from './common';

export interface Income {
  id: string;
  user_id: string;
  source: string;
  amount: number;
  frequency: Frequency;
  is_primary: boolean;
}

export async function listIncomes(): Promise<Income[]> {
  return unwrap(await supabase.from('incomes').select('*').order('is_primary', { ascending: false })) as unknown as Income[];
}

export interface IncomeInput {
  source: string;
  amount: number;
  frequency: Frequency;
  is_primary: boolean;
}

export async function createIncome(input: IncomeInput): Promise<Income> {
  const user_id = await uid();
  return unwrap(
    await supabase.from('incomes').insert({ user_id, ...input }).select().single()
  ) as unknown as Income;
}

export async function updateIncome(id: string, input: IncomeInput): Promise<Income> {
  return unwrap(
    await supabase.from('incomes').update(input).eq('id', id).select().single()
  ) as unknown as Income;
}

export async function deleteIncome(id: string): Promise<void> {
  unwrap(await supabase.from('incomes').delete().eq('id', id));
}
