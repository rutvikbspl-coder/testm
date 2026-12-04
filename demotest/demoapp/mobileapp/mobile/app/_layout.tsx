import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { AppStateProvider } from '../src/store/AppStateContext';
import { ToastAndPushOverlay } from '../src/components/ToastAndPushOverlay';

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppStateProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
          <ToastAndPushOverlay />
        </AppStateProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

