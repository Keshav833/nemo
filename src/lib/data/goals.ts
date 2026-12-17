// Data access for the `savings_goals` table.
import { supabase } from '../supabase';
import { todayISO } from '../money';
import { uid, unwrap } from './common';

export interface SavingsGoal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null; // YYYY-MM-DD
  achieved_at: string | null; // timestamp once the goal is complete
}

export async function listGoals(): Promise<SavingsGoal[]> {
  // Unachieved goals first, then by title for stable ordering
  return unwrap(
    await supabase
      .from('savings_goals')
      .select('*')
      .order('achieved_at', { ascending: true, nullsFirst: true })
      .order('title')
  ) as unknown as SavingsGoal[];
}

export interface GoalInput {
  title: string;
  target_amount: number;
  target_date?: string | null;
}

export async function createGoal(input: GoalInput): Promise<SavingsGoal> {
  const user_id = await uid();
  return unwrap(
    await supabase
      .from('savings_goals')
      .insert({
        user_id,
        title: input.title.trim(),
        target_amount: input.target_amount,
        saved_amount: 0,
        target_date: input.target_date || null,
      })
      .select()
      .single()
  ) as unknown as SavingsGoal;
}

export async function updateGoal(id: string, input: GoalInput): Promise<SavingsGoal> {
  return unwrap(
    await supabase
      .from('savings_goals')
      .update({
        title: input.title.trim(),
        target_amount: input.target_amount,
        target_date: input.target_date || null,
      })
      .eq('id', id)
      .select()
      .single()
  ) as unknown as SavingsGoal;
}

// "Add money" to a goal. If the new total reaches the target we stamp
// achieved_at so the UI can celebrate.
export async function addToGoal(id: string, amount: number): Promise<SavingsGoal> {
  const { data: goal, error } = await supabase.from('savings_goals').select('*').eq('id', id).single();
  if (error || !goal) throw new Error(error?.message ?? 'Goal not found');

  const saved = Number(goal.saved_amount) + amount;
  const achieved = saved >= Number(goal.target_amount);
  return unwrap(
    await supabase
      .from('savings_goals')
      .update({
        saved_amount: saved,
        achieved_at: achieved ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .select()
      .single()
  ) as unknown as SavingsGoal;
}

export async function deleteGoal(id: string): Promise<void> {
  unwrap(await supabase.from('savings_goals').delete().eq('id', id));
}
