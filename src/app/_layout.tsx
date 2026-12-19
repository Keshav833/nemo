import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import {
  Commissioner_400Regular,
  Commissioner_500Medium,
  Commissioner_600SemiBold,
} from '@expo-google-fonts/commissioner';
import { SourceCodePro_500Medium } from '@expo-google-fonts/source-code-pro';
import { AuthProvider, useAuth } from '../lib/auth-context';
import { configError } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';

function RootNavigator() {
  const { session, loading } = useAuth();
  // Show a spinner while fonts/session restore instead of a blank screen.
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Commissioner_400Regular,
    Commissioner_500Medium,
    Commissioner_600SemiBold,
    SourceCodePro_500Medium,
  });

  if (configError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 }}>
        <Text style={{ fontFamily: fonts.headline, fontSize: 20, color: colors.text, textAlign: 'center', marginBottom: 8 }}>
          App configuration is missing
        </Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.mutedText, textAlign: 'center' }}>
          {configError}
        </Text>
      </View>
    );
  }

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </KeyboardProvider>
  );
}

// Catches render errors anywhere in the navigation tree so a crash shows a
// readable screen instead of a silent white/blank app.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 }}>
      <Text style={{ fontFamily: fonts.headline, fontSize: 20, color: colors.text, textAlign: 'center', marginBottom: 8 }}>
        Something went wrong
      </Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.mutedText, textAlign: 'center', marginBottom: 24 }}>
        {error.message}
      </Text>
      <Pressable
        onPress={() => retry()}
        style={{ backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 12 }}
      >
        <Text style={{ fontFamily: fonts.label, fontSize: 14, color: colors.card }}>Restart</Text>
      </Pressable>
    </View>
  );
}
