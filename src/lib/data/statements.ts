// Data access for bank-statement imports: the `statements` table plus the
// unconfirmed `transactions` rows an import produces (source='statement').
// Unconfirmed rows are invisible everywhere else — only this file queries them.
import { supabase } from '../supabase';
import { uid, unwrap } from './common';
import type { Transaction } from './transactions';

export type StatementStatus = 'uploaded' | 'processing' | 'review' | 'confirmed' | 'failed';

export interface StatementCategoryTotal {
  category: string;
  amount: number;
}

// `summary` jsonb written by the server after extraction (all math in code).
export interface StatementSummary {
  totalIncome: number;
  totalExpenses: number;
  byCategory: StatementCategoryTotal[];
  count: number;
  period?: { from: string; to: string };
  possibleDuplicateIds?: string[];
}

export interface Statement {
  id: string;
  user_id: string;
  file_path: string;
  file_name: string | null;
  status: StatementStatus;
  error_message: string | null;
  summary: StatementSummary | null;
  created_at: string;
}

// ---- statements row ----

export async function createStatement(filePath: string, fileName: string): Promise<Statement> {
  const user_id = await uid();
  return unwrap(
    await supabase
      .from('statements')
      .insert({ user_id, file_path: filePath, file_name: fileName, status: 'uploaded' })
      .select()
      .single()
  ) as unknown as Statement;
}

export async function getStatement(id: string): Promise<Statement | null> {
  const res = await supabase.from('statements').select('*').eq('id', id).maybeSingle();
  if (res.error) throw new Error(res.error.message);
  return res.data as unknown as Statement | null;
}

// ---- extracted (unconfirmed) transactions ----

export async function listPendingTransactions(statementId: string): Promise<Transaction[]> {
  return unwrap(
    await supabase
      .from('transactions')
      .select('*')
      .eq('statement_id', statementId)
      .eq('is_confirmed', false)
      .order('occurred_on', { ascending: false })
      .order('description', { ascending: true })
  ) as unknown as Transaction[];
}

export interface PendingTxnPatch {
  amount?: number;
  occurred_on?: string;
  description?: string | null;
  category?: string | null;
  type?: 'income' | 'expense';
}

export async function updatePendingTransaction(id: string, patch: PendingTxnPatch): Promise<void> {
  unwrap(await supabase.from('transactions').update(patch).eq('id', id).eq('is_confirmed', false));
}

export async function deletePendingTransaction(id: string): Promise<void> {
  unwrap(
    await supabase.from('transactions').delete().eq('id', id).eq('is_confirmed', false)
  );
}

// ---- confirm / discard ----

// Confirm every remaining unconfirmed row for this statement, then mark the
// statement itself confirmed. Mirrors POST /statements/:id/confirm on the
// server — done directly here so the app doesn't need a second network hop.
export async function confirmStatement(statementId: string): Promise<number> {
  const { data, error } = await supabase
    .from('transactions')
    .update({ is_confirmed: true })
    .eq('statement_id', statementId)
    .eq('is_confirmed', false)
    .select('id');
  if (error) throw new Error(error.message);
  unwrap(await supabase.from('statements').update({ status: 'confirmed' }).eq('id', statementId));
  return data?.length ?? 0;
}

// Throw away an import: delete its unconfirmed rows AND the statements row
// (which also removes the stored PDF reference; the storage object is left —
// RLS on the bucket keeps it private either way).
export async function discardStatement(statementId: string): Promise<void> {
  unwrap(
    await supabase
      .from('transactions')
      .delete()
      .eq('statement_id', statementId)
      .eq('is_confirmed', false)
  );
  unwrap(await supabase.from('statements').delete().eq('id', statementId));
}
