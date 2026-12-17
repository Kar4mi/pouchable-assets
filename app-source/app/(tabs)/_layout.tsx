import React, { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { FloatingDock } from '../../src/components/FloatingDock';
import { OnboardingModal } from '../../src/components/OnboardingModal';

export default function TabLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  useEffect(() => {
    if (pathnameRef.current !== '/' && pathnameRef.current !== '/index') {
      router.replace('/');
    }
  }, [router]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (prev === 'background' && nextState === 'active') {
        if (pathnameRef.current !== '/' && pathnameRef.current !== '/index') {
          router.replace('/');
        }
      }
    });
    return () => sub.remove();
  }, [router]);

  return (
    <>
      <OnboardingModal />
      <Tabs
        tabBar={(props) => <FloatingDock {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Hoy' }} />
        <Tabs.Screen name="two" options={{ title: 'Latas' }} />
        <Tabs.Screen name="progress" options={{ title: 'Progreso' }} />
        <Tabs.Screen name="settings" options={{ title: 'Ajustes' }} />
      </Tabs>
    </>
  );
}
