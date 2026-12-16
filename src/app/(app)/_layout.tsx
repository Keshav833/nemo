import { Stack } from 'expo-router';

export default function AppLayout() {
  console.log(
    'URL?',
    !!process.env.EXPO_PUBLIC_SUPABASE_URL,
    'KEY?',
    !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
  );

  return <Stack screenOptions={{ headerShown: false }} />;
}
