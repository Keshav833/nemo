import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, space } from '../lib/theme';
import { Nemo } from './Nemo';

function LabeledInput({
  label,
  icon,
  rightAdornment,
  ...inputProps
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  rightAdornment?: React.ReactNode;
} & React.ComponentProps<typeof TextInput>) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          focused && { borderColor: colors.primary, borderWidth: 1.5 },
        ]}
      >
        <Ionicons name={icon} size={19} color={colors.muted} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholderTextColor={colors.muted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...inputProps}
        />
        {rightAdornment}
      </View>
    </View>
  );
}

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const isSignup = mode === 'signup';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(message: string) {
    setError(message);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }

  async function submit() {
    setError(null);
    if (isSignup && !name.trim()) return fail('Please tell Nemo your name.');
    if (!email.includes('@')) return fail('Enter a valid email address.');
    if (password.length < 6) return fail('Password must be at least 6 characters.');

    setLoading(true);
    const res = isSignup
      ? await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: name.trim() } },
        })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);

    if (res.error) return fail(res.error.message);
    if (!res.data.session) return fail('Check your inbox to confirm your email, then log in.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // No navigation needed: the root layout redirects as soon as a session exists.
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ alignItems: 'center', marginBottom: space.xl, gap: space.md }}>
            <Nemo size={96} mood={error ? 'worried' : 'happy'} />
            <View style={{ alignItems: 'center', gap: space.xs }}>
              <Text style={styles.title}>{isSignup ? 'Create your account' : 'Welcome back'}</Text>
              <Text style={styles.subtitle}>
                {isSignup ? 'Nemo will help you understand your money.' : 'Log in to see your finances.'}
              </Text>
            </View>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {isSignup && (
            <LabeledInput
              label="Your name"
              icon="person-outline"
              placeholder="Aarav Sharma"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          )}
          <LabeledInput
            label="Email"
            icon="mail-outline"
            placeholder="you@example.in"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <LabeledInput
            label="Password"
            icon="lock-closed-outline"
            placeholder={isSignup ? 'At least 6 characters' : 'Enter your password'}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            rightAdornment={
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8} style={{ padding: 4 }}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
              </Pressable>
            }
          />

          <Pressable
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }, loading && { opacity: 0.7 }]}
            onPress={submit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.buttonText}>{isSignup ? 'Sign up' : 'Log in'}</Text>
            )}
          </Pressable>

          <Pressable onPress={() => router.replace(isSignup ? '/login' : '/signup')} style={{ marginTop: space.lg }}>
            <Text style={styles.footer}>
              {isSignup ? 'Already have an account? ' : 'New here? '}
              <Text style={styles.footerLink}>{isSignup ? 'Log in' : 'Create an account'}</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.xl, paddingTop: space.xl, flexGrow: 1, justifyContent: 'center' },
  title: { fontFamily: fonts.headline, fontSize: 24, lineHeight: 30, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.mutedText, textAlign: 'center' },
  errorBanner: {
    backgroundColor: colors.dangerContainer,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    marginBottom: space.lg,
  },
  errorText: { fontFamily: fonts.body, fontSize: 13, color: colors.dangerContainerText },
  label: { fontFamily: fonts.label, fontSize: 15, color: colors.text, marginBottom: space.xs },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingLeft: space.lg,
  },
  inputIcon: { marginRight: space.sm },
  input: {
    flex: 1,
    paddingVertical: space.md,
    paddingRight: space.lg,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: space.lg,
    alignItems: 'center',
    marginTop: space.sm,
  },
  buttonText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 15, letterSpacing: 0.1 },
  footer: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, textAlign: 'center' },
  footerLink: { fontFamily: fonts.label, fontSize: 15, color: colors.primaryText },
});
