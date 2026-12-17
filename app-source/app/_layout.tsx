import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAppTheme } from '../src/hooks/useAppTheme';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';

export default function RootLayout() {
  const theme = useAppTheme();

  return (
    <AppErrorBoundary>
      <StatusBar style={theme.isLight ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.canvasTint } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </AppErrorBoundary>
  );
}
