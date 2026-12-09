import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { RoamverlyWordmark } from '../src/components/RoamverlyLogo';
import { useAppState } from '../src/store/AppStateContext';
import { BrandColors, Spacing } from '../src/theme/tokens';

export default function IndexRedirect() {
  const { currentUser, activeRole, hasSeenOnboarding, isAuthHydrating } = useAppState();

  if (isAuthHydrating) {
    return (
      <View style={styles.splash}>
        <RoamverlyWordmark size="lg" showTagline />
        <ActivityIndicator size="large" color={BrandColors.warmGold} style={{ marginTop: Spacing.lg }} />
      </View>
    );
  }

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

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
    padding: Spacing.xl,
  },
});
