// Gemini wrapper for Nemo's chat brain.
// Isolated here so swapping providers later only touches this file.
import { GoogleGenAI } from '@google/genai';
import { config } from './config';

export interface NemoReply {
  reply: string;
  mood: 'happy' | 'thinking' | 'worried' | 'celebrating';
  suggestions: string[];
}

const MOODS = new Set(['happy', 'thinking', 'worried', 'celebrating']);

const ai = config.geminiApiKey ? new GoogleGenAI({ apiKey: config.geminiApiKey }) : null;

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

function toGeminiContents(history: ChatMessage[], userMessage: string) {
  const contents = history.map((m) => ({
    role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
    parts: [{ text: m.content }],
  }));
  contents.push({ role: 'user' as const, parts: [{ text: userMessage }] });
  return contents;
}

// Ask Gemini for Nemo's reply. Expects JSON {reply, mood, suggestions};
// parses defensively — on any failure returns the raw text as the reply.
export async function generateNemoReply(
  systemPrompt: string,
  history: ChatMessage[],
  userMessage: string
): Promise<NemoReply> {
  if (!ai) throw new Error('GEMINI_API_KEY is not configured');
  const res = await ai.models.generateContent({
    model: config.geminiModel,
    contents: toGeminiContents(history, userMessage),
    config: {
      systemInstruction: systemPrompt,
      maxOutputTokens: 700,
      responseMimeType: 'application/json',
    },
  });

  const text = (res.text ?? '').trim();
  return parseReply(text);
}

// ---------- bank statement extraction ----------

// Prompt for turning an Indian bank-statement PDF into structured transactions.
// The model only extracts — ALL validation, dedupe and summary math happen in code.
const STATEMENT_PROMPT = `You are extracting transactions from an Indian bank statement PDF.

Rules:
- This is an Indian bank statement. Dates may appear as DD/MM/YYYY or DD/MM/YY — always output ISO "YYYY-MM-DD". If a year is ambiguous, prefer the year that makes the date fall inside the statement period.
- Amounts are in INR (₹). Output positive numbers only.
- The statement has separate debit and credit columns — use them to decide "type": debit = "expense", credit = "income". Never infer type from the sign alone.
- IGNORE opening balance, closing balance, and balance/total rows — they are not transactions.
- Category must be one of: housing, groceries, transport, utilities, shopping, entertainment, subscriptions, healthcare, debt, other.
  - EMI / loan repayment / card payment narration -> "debt"
  - Map UPI/bank merchants by name to the best-fitting category (e.g. a grocery store -> "groceries", a pharmacy -> "healthcare", a restaurant/food delivery -> "entertainment", "other" if unsure).
  - Salary / employer credits are "income" with category null.
- Do NOT invent rows. If the PDF is unreadable or has no transactions, return { "transactions": [], "notes": "..." }.
- Output strict JSON only, no markdown:
{
  "transactions": [
    { "date": "YYYY-MM-DD", "description": "short merchant/narration", "amount": 123.45, "type": "expense" | "income", "category": "housing" | ... | null }
  ],
  "period": { "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" },
  "notes": "optional short note"
}`;

// Send a PDF (base64) to Gemini and return the parsed JSON extraction.
// Throws on AI/parse failure — callers turn that into a friendly error.
export async function extractStatement(pdfBase64: string): Promise<unknown> {
  if (!ai) throw new Error('GEMINI_API_KEY is not configured');
  const res = await ai.models.generateContent({
    model: config.geminiModel,
    contents: [
      {
        role: 'user' as const,
        parts: [
          { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
          { text: STATEMENT_PROMPT },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      maxOutputTokens: 16000, // long statements produce long JSON
    },
  });

  const text = (res.text ?? '').trim();
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}

export function parseReply(text: string): NemoReply {
  // Strip markdown code fences if the model adds them anyway
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const reply = typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : cleaned;
    const moodRaw = typeof parsed.mood === 'string' ? parsed.mood : 'happy';
    const mood = (MOODS.has(moodRaw) ? moodRaw : 'happy') as NemoReply['mood'];
    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions.filter((s): s is string => typeof s === 'string').slice(0, 3)
      : [];
    return { reply, mood, suggestions };
  } catch {
    return { reply: cleaned || 'Sorry, I could not come up with a reply — could you try again?', mood: 'happy', suggestions: [] };
  }
}
