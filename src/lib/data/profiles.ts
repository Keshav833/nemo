// Data access for the `profiles` table (one row per user, created by trigger).
import { supabase } from '../supabase';
import { uid, unwrap } from './common';

export interface Profile {
  id: string; // = auth user id (profiles has no user_id column)
  user_id?: string;
  name: string | null;
  current_savings: number | null;
  // Onboarding columns (written by src/lib/data/onboarding.ts)
  onboarding_completed?: boolean | null;
}

// Returns null when the user has no profile row yet (brand-new account).
// NOTE: profiles has no user_id column — its primary key `id` IS the auth user id.
export async function getProfile(): Promise<Profile | null> {
  const user_id = await uid();
  const res = await supabase.from('profiles').select('*').eq('id', user_id).maybeSingle();
  if (res.error) return null; // missing column/table shouldn't break the dashboard
  return (res.data as unknown as Profile) ?? null;
}
