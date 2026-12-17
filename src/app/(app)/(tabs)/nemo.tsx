import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Nemo } from '../../../components/Nemo';
import { colors } from '../../../lib/theme';

// Chat placeholder — the Claude-powered chat screen comes later.
export default function NemoChat() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Nemo size={170} mood="happy" />
        <Text style={styles.title}>Hi, I'm Nemo!</Text>
        <Text style={styles.subtitle}>
          Soon you'll be able to ask me anything about your money — spending, budgets, goals — and I'll answer using your real data.
        </Text>
        <View style={styles.comingSoon}>
          <Text style={styles.comingSoonText}>Chat coming soon</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 24 },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: 10, textAlign: 'center', lineHeight: 22, paddingHorizontal: 8 },
  comingSoon: {
    marginTop: 24,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  comingSoonText: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
});
