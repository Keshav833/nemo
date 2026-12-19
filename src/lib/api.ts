// Client for the Nemo chat API (server/ Express backend).
// The server URL comes from EXPO_PUBLIC_API_URL — for local dev use your
// machine's LAN IP (e.g. http://192.168.1.10:3000), not localhost, because
// the phone is a separate device.
import { supabase } from './supabase';
import type { Mood } from '../components/Nemo';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export interface ChatResponse {
  conversationId: string;
  reply: string;
  mood: Mood;
  suggestions: string[];
}

export async function sendChatMessage(conversationId: string | null, message: string): Promise<ChatResponse> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Not signed in');

  const res = await fetch(`${API_URL}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ conversationId: conversationId ?? undefined, message }),
  });

  const body = (await res.json().catch(() => null)) as { error?: string } & Partial<ChatResponse>;
  if (!res.ok) {
    throw new Error(body?.error ?? `Chat request failed (${res.status})`);
  }
  if (!body?.reply || !body.conversationId) {
    throw new Error('Unexpected response from chat server');
  }
  return body as ChatResponse;
}

// Kick off server-side bank-statement extraction (POST /statements/process).
// Returns after the server accepts the job (202); the app then polls the
// statements row until status is 'review' or 'failed'.
export async function processStatement(statementId: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Not signed in');

  const res = await fetch(`${API_URL}/statements/process`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ statementId }),
  });

  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) {
    throw new Error(body?.error ?? `Statement request failed (${res.status})`);
  }
}
