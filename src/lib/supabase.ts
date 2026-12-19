import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Never throw at import time — a missing env var in a release build would
// crash before any UI can render. Instead export `configError` so the root
// layout can show a readable message, and build the client with syntactically
// valid placeholders (it will never be used when configError is set).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const configError: string | null = !url
  ? 'EXPO_PUBLIC_SUPABASE_URL'
  : !anonKey
    ? 'EXPO_PUBLIC_SUPABASE_ANON_KEY'
    : null;

export const supabase = createClient(url ?? 'https://placeholder.supabase.co', anonKey ?? 'placeholder-anon-key', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Keep the session token fresh only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
