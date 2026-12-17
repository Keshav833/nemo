// Small shared helpers for the data layer: auth user id + error unwrapping.
import { supabase } from '../supabase';

// Every table has user_id + RLS, so every write needs the signed-in user's id.
export async function uid(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Not signed in');
  return data.user.id;
}

// Supabase returns { data, error } instead of throwing — this converts an
// error response into a thrown Error so callers can use try/catch.
export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}
