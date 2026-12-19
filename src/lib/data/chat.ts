// Data access for chat history: `conversations` + `messages` tables.
// The server writes these rows during POST /chat; here we only read them back.
import { supabase } from '../supabase';
import { uid } from './common';
import type { Mood } from '../../components/Nemo';

export interface Conversation {
  id: string;
  title: string | null;
  updated_at: string | null;
}

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mood: Mood | null;
}

// Most recently active conversation for the signed-in user (RLS-scoped).
export async function latestConversation(): Promise<Conversation | null> {
  const user_id = await uid();
  const res = await supabase
    .from('conversations')
    .select('id, title, updated_at')
    .eq('user_id', user_id)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (res.error) return null; // table/column mismatch shouldn't break the chat UI
  return (res.data as Conversation | null) ?? null;
}

// Last N messages of a conversation, chronological. `mood` is selected
// defensively — if the column doesn't exist we retry without it.
export async function recentMessages(conversationId: string, limit = 10): Promise<StoredMessage[]> {
  const query = (cols: string) =>
    supabase
      .from('messages')
      .select(cols)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(limit);

  let res = await query('id, role, content, mood');
  if (res.error) res = await query('id, role, content');
  if (res.error) return [];

  return ((res.data ?? []) as unknown as Record<string, unknown>[])
    .slice()
    .reverse()
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      id: String(m.id),
      role: m.role as 'user' | 'assistant',
      content: String(m.content ?? ''),
      mood: (m.mood as Mood | null) ?? null,
    }));
}
