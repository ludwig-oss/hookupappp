import '../api/http';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DemoChrome } from '../demo/DemoChrome';
import { demoGeneration, subscribeDemoStore } from '../demo/store';
import { AuthProvider, useAuth } from '../state/AuthContext';
import { ProfileSetupScreen } from '../screens/ProfileSetupScreen';
import { colors } from '../ui/theme';

export const unstable_settings = {
  anchor: '(tabs)',
};

function DemoFrame({ children }: { children: ReactNode }) {
  const [epoch, setEpoch] = useState(demoGeneration());
  useEffect(
    () =>
      subscribeDemoStore(() => {
        setEpoch(demoGeneration());
      }),
    []
  );
  return (
    <View key={epoch} style={styles.frame}>
      {children}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <DemoFrame>
          <RootNavigator />
        </DemoFrame>
        <DemoChrome />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.pink} />
        <Text style={styles.bootText}>Opening your session…</Text>
      </View>
    );
  }

  if (user && user.profileSetupComplete === false) {
    return <ProfileSetupScreen />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  boot: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 12 },
  bootText: { color: colors.text, fontSize: 16 },
});
