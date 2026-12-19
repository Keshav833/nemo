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
