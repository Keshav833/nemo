// Shared list states: loading spinner, error + retry, and friendly empty states.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Nemo } from './Nemo';
import { colors, fonts, radius, space } from '../lib/theme';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Nemo size={90} mood="worried" />
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.muted}>{message}</Text>
      <Pressable style={styles.retry} onPress={onRetry}>
        <Text style={styles.retryText}>Retry</Text>
      </Pressable>
    </View>
  );
}

export function EmptyState({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.center}>
      <Nemo size={90} mood="thinking" />
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  title: { fontFamily: fonts.headline, fontSize: 18, color: colors.text, marginTop: space.lg, textAlign: 'center' },
  muted: { fontFamily: fonts.body, fontSize: 14, color: colors.mutedText, marginTop: space.xs + 2, textAlign: 'center' },
  retry: {
    marginTop: space.lg,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    paddingVertical: space.md - 2,
  },
  retryText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 15 },
});
