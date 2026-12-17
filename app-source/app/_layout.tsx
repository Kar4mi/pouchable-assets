import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAppTheme } from '../src/hooks/useAppTheme';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { initPurchases, syncProEntitlement } from '../src/utils/purchases';
import { usePouchStore } from '../src/store/usePouchStore';

export default function RootLayout() {
  const theme = useAppTheme();

  useEffect(() => {
    void initPurchases()
      .then(() => syncProEntitlement())
      .then((res) => {
        if (res) {
          usePouchStore.getState().setProStatus(res.active, res.planId);
        }
      });
  }, []);

  return (
    <AppErrorBoundary>
      <StatusBar style={theme.isLight ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.canvasTint } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </AppErrorBoundary>
  );
}
