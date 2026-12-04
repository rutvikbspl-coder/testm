import React from 'react';
import { Redirect } from 'expo-router';
import { useAppState } from '../src/store/AppStateContext';

export default function IndexRedirect() {
  const { currentUser, activeRole, hasSeenOnboarding } = useAppState();

  if (!currentUser && !hasSeenOnboarding) {
    return <Redirect href="/(auth)/onboarding" />;
  }
  if (!currentUser) {
    return <Redirect href="/(auth)/welcome" />;
  }
  if (activeRole === 'admin') {
    return <Redirect href="/(admin)/payments" />;
  }
  if (activeRole === 'host') {
    return <Redirect href="/(host)/dashboard" />;
  }
  return <Redirect href="/(guest)/explore" />;
}

