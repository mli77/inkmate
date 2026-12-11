import '@/lib/i18n';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/lib/toast';
import { colors } from '@/lib/theme';

function RootStack() {
  const { session, ready } = useAuth();
  const { t } = useTranslation();

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      {/* Écrans réservés aux membres connectés */}
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="post/[id]" options={{ title: t('comments.title') }} />
        <Stack.Screen name="user/[id]" options={{ title: '' }} />
        <Stack.Screen name="messages/index" options={{ title: t('messages.title') }} />
        <Stack.Screen name="messages/[id]" options={{ title: '' }} />
        <Stack.Screen name="quests" options={{ title: t('quests.title'), presentation: 'modal' }} />
      </Stack.Protected>
      {/* Connexion / inscription */}
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <StatusBar style="light" />
          <RootStack />
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
