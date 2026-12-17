import React from 'react';
import { Tabs } from 'expo-router';
import { FloatingDock } from '../../src/components/FloatingDock';
import { OnboardingModal } from '../../src/components/OnboardingModal';

export default function TabLayout() {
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
