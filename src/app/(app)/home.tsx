// Temporary home screen: proves auth + database + RLS work end to end.
// Will be replaced by onboarding / the real dashboard.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Nemo } from '../../components/Nemo';
import { supabase } from '../../lib/supabase';
import { colors, radius } from '../../lib/theme';

export default function Home() {
  const [name, setName] = useState('');

  useEffect(() => {
    supabase
      .from('profiles')
      .select('name')
      .single()
      .then(({ data }) => setName(data?.name ?? ''));
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Nemo size={120} mood="celebrating" />
        <Text style={styles.title}>You're in{name ? `, ${name}` : ''}!</Text>
        <Text style={styles.subtitle}>Auth and database are connected. Onboarding comes next.</Text>
      </View>
      <Pressable style={styles.button} onPress={() => supabase.auth.signOut()}>
        <Text style={styles.buttonText}>Log out</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 28 },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: 8, textAlign: 'center' },
  button: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
});
