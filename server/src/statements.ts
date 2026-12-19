// Bank-statement import endpoints:
//   POST /statements/process        — kicks off async Gemini extraction, returns 202
//   POST /statements/:id/confirm    — marks extracted rows confirmed
// The app polls the statements row until status is 'review' or 'failed'.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireAuth, type AuthedRequest } from './auth';
import { userClient } from './supabase';
import { extractStatement } from './ai';

export const statementRouter = Router();

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const EXPENSE_CATEGORIES = new Set([
  'housing', 'groceries', 'transport', 'utilities', 'shopping',
  'entertainment', 'subscriptions', 'healthcare', 'debt', 'other',
]);

// 5 statement processes/minute per signed-in user (PDF parsing is expensive)
const statementLimiter = rateLimit({
  windowMs: 60_000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => (req as AuthedRequest).userId ?? ipKeyGenerator(req.ip ?? ''),
  handler: (_req, res) => {
    res.status(429).json({ error: 'Too many uploads — please try again in a minute.' });
  },
});

// ---------- zod schemas for the model output ----------
const txnSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1).max(300),
  amount: z.number().positive(),
  type: z.enum(['income', 'expense']),
  category: z.string().max(50).nullish(),
});
const extractionSchema = z.object({
  transactions: z.array(z.unknown()).max(3000),
  period: z.object({ from: z.string(), to: z.string() }).nullish(),
  notes: z.string().max(1000).nullish(),
});

// Friendly failure — message is shown verbatim to the user.
class StatementFail extends Error {}

function failStatement(supabase: SupabaseClient, statementId: string, message: string) {
  return supabase
    .from('statements')
    .update({ status: 'failed', error_message: message })
    .eq('id', statementId);
}

// Dedupe key: same date + amount + normalised description = same transaction.
function dedupeKey(date: string, amount: number, description: string): string {
  const desc = description.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);
  return `${date}|${amount.toFixed(2)}|${desc}`;
}

interface NormalizedTxn {
  id: string;
  user_id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string | null;
  description: string;
  occurred_on: string;
  source: 'statement';
  statement_id: string;
  is_confirmed: false;
}

function normalizeTxn(raw: z.infer<typeof txnSchema>, userId: string, statementId: string): NormalizedTxn {
  const type = raw.type;
  let category: string | null = null;
  if (type === 'expense') {
    const c = (raw.category ?? 'other').toLowerCase().trim();
    category = EXPENSE_CATEGORIES.has(c) ? c : 'other';
  }
  return {
    id: randomUUID(),
    user_id: userId,
    type,
    amount: Math.round(raw.amount * 100) / 100,
    category,
    description: raw.description.trim(),
    occurred_on: raw.date,
    source: 'statement',
    statement_id: statementId,
    is_confirmed: false,
  };
}

// The whole extraction pipeline — runs async after the 202 response.
// Every failure path writes status='failed' + a friendly error_message.
async function processStatement(
  supabase: SupabaseClient,
  statement: { id: string; user_id: string; file_path: string; file_name: string | null }
): Promise<void> {
  const statementId = statement.id;
  const userId = statement.user_id;
  try {
    // 1. Download the PDF from the private bucket (RLS-scoped client)
    const { data: blob, error: dlErr } = await supabase.storage
      .from('statements')
      .download(statement.file_path);
    if (dlErr || !blob) {
      throw new StatementFail("We couldn't read the uploaded file — please try uploading it again.");
    }
    if (blob.size > MAX_PDF_BYTES) {
      throw new StatementFail('This PDF is larger than 10 MB — please upload a smaller statement.');
    }
    const pdfBase64 = Buffer.from(await blob.arrayBuffer()).toString('base64');

    // 2. Gemini extraction (inline PDF data — works for scanned statements too)
    let raw: unknown;
    try {
      raw = await extractStatement(pdfBase64);
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      console.error(`statement ${statementId} AI extraction failed:`, detail);
      if (/GEMINI_API_KEY/.test(detail)) {
        throw new StatementFail('The AI service is not configured on the server.');
      }
      throw new StatementFail('The AI service is unavailable right now — please try again in a moment.');
    }

    // 3. zod-validate the envelope, then validate/drop each row individually
    const envelope = extractionSchema.safeParse(raw);
    const rawRows = envelope.success ? envelope.data.transactions : [];
    const valid: z.infer<typeof txnSchema>[] = [];
    for (const item of rawRows) {
      const r = txnSchema.safeParse(item);
      if (r.success) valid.push(r.data);
    }
    if (valid.length === 0) {
      throw new StatementFail(
        'No transactions could be read from this PDF. If it is password-protected or image-only, please try a clearer scan.'
      );
    }

    // 4. Dedupe: skip exact repeats inside the file; flag rows that match an
    //    existing transaction (kept so the user can review/delete them).
    const { data: existing, error: exErr } = await supabase
      .from('transactions')
      .select('occurred_on, amount, description')
      .eq('user_id', userId);
    if (exErr) throw new Error(`dedupe lookup: ${exErr.message}`);
    const existingKeys = new Set(
      (existing ?? []).map((t) =>
        dedupeKey(String(t.occurred_on), Number(t.amount), String(t.description ?? ''))
      )
    );

    const seen = new Set<string>();
    const rows: NormalizedTxn[] = [];
    const flaggedIds = new Set<string>();
    for (const v of valid) {
      const key = dedupeKey(v.date, v.amount, v.description);
      if (seen.has(key)) continue; // exact repeat inside the same file
      seen.add(key);
      const row = normalizeTxn(v, userId, statementId);
      if (existingKeys.has(key)) flaggedIds.add(row.id);
      rows.push(row);
    }
    if (rows.length === 0) {
      throw new StatementFail('No new transactions found — they may already be recorded.');
    }

    // Reprocessing is idempotent: clear any previous unconfirmed rows first.
    await supabase
      .from('transactions')
      .delete()
      .eq('statement_id', statementId)
      .eq('is_confirmed', false);

    // 5. Insert in chunks; we generated the ids so flagging stays exact.
    for (let i = 0; i < rows.length; i += 200) {
      const { error: insErr } = await supabase.from('transactions').insert(rows.slice(i, i + 200));
      if (insErr) throw new Error(`transaction insert: ${insErr.message}`);
    }

    // 6. Summary is computed HERE in code — never trust the model's math.
    let totalIncome = 0;
    let totalExpenses = 0;
    const byCategory = new Map<string, number>();
    for (const r of rows) {
      if (r.type === 'income') totalIncome += r.amount;
      else {
        totalExpenses += r.amount;
        const c = r.category ?? 'other';
        byCategory.set(c, (byCategory.get(c) ?? 0) + r.amount);
      }
    }
    const dates = rows.map((r) => r.occurred_on).sort();
    const summary = {
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      byCategory: [...byCategory.entries()]
        .map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
        .sort((a, b) => b.amount - a.amount),
      count: rows.length,
      period: envelope.success && envelope.data.period?.from && envelope.data.period?.to
        ? { from: envelope.data.period.from, to: envelope.data.period.to }
        : { from: dates[0], to: dates[dates.length - 1] },
      possibleDuplicateIds: [...flaggedIds],
    };

    // 7. Ready for user review
    const { error: upErr } = await supabase
      .from('statements')
      .update({ status: 'review', summary, error_message: null })
      .eq('id', statementId);
    if (upErr) throw new Error(`statement update: ${upErr.message}`);
    console.log(`statement ${statementId}: ${rows.length} rows extracted, ${flaggedIds.size} flagged`);
  } catch (err) {
    const message =
      err instanceof StatementFail
        ? err.message
        : 'Something went wrong while reading your statement — please try again.';
    console.error(`statement ${statementId} processing failed:`, err instanceof Error ? err.message : err);
    await failStatement(supabase, statementId, message);
  }
}

// ---------- routes ----------

const processSchema = z.object({ statementId: z.string().uuid() });

// Kick off extraction. Returns 202 immediately; the app polls the row.
statementRouter.post('/process', requireAuth, statementLimiter, async (req: AuthedRequest, res) => {
  const parsed = processSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  const supabase = userClient(req.accessToken as string);
  const { data: st, error } = await supabase
    .from('statements')
    .select('id, user_id, file_path, file_name, status')
    .eq('id', parsed.data.statementId)
    .maybeSingle();
  if (error) {
    console.error('statement lookup failed:', error.message);
    res.status(500).json({ error: 'Something went wrong — please try again.' });
    return;
  }
  if (!st) {
    res.status(404).json({ error: 'Statement not found' });
    return;
  }
  if (st.status === 'confirmed') {
    res.status(409).json({ error: 'This statement has already been confirmed.' });
    return;
  }

  // Mark processing, then run the pipeline in the background.
  const { error: upErr } = await supabase
    .from('statements')
    .update({ status: 'processing', error_message: null })
    .eq('id', st.id);
  if (upErr) {
    console.error('statement status update failed:', upErr.message);
    res.status(500).json({ error: 'Something went wrong — please try again.' });
    return;
  }

  // Fire-and-forget: processStatement updates the row to review/failed itself.
  void processStatement(supabase, st);
  res.status(202).json({ status: 'processing' });
});

// Confirm extracted rows (alternative to doing it directly from the app).
statementRouter.post('/:id/confirm', requireAuth, statementLimiter, async (req: AuthedRequest, res) => {
  const supabase = userClient(req.accessToken as string);
  const id = req.params.id;

  const { data: st, error: stErr } = await supabase
    .from('statements')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();
  if (stErr) {
    console.error('statement lookup failed:', stErr.message);
    res.status(500).json({ error: 'Something went wrong — please try again.' });
    return;
  }
  if (!st) {
    res.status(404).json({ error: 'Statement not found' });
    return;
  }
  if (st.status !== 'review') {
    res.status(409).json({ error: 'This statement is not ready to confirm.' });
    return;
  }

  const { data: rows, error: txErr } = await supabase
    .from('transactions')
    .update({ is_confirmed: true })
    .eq('statement_id', id)
    .eq('is_confirmed', false)
    .select('id');
  if (txErr) {
    console.error('confirm transactions failed:', txErr.message);
    res.status(500).json({ error: 'Something went wrong — please try again.' });
    return;
  }
  await supabase.from('statements').update({ status: 'confirmed' }).eq('id', id);
  res.json({ confirmed: rows?.length ?? 0 });
});
