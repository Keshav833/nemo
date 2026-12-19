import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from './config';

// Client used only to verify the user's access token (auth.getUser).
// It has no user session of its own, so RLS doesn't apply to it —
// it's only used for token verification, never for data queries.
export const authClient: SupabaseClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Per-request client: every query runs under the user's JWT, so
// Row Level Security scopes all reads/writes to that user automatically.
export function userClient(accessToken: string): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
