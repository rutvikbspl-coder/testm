import React from 'react';
import { ScrollView, View, Text, TouchableOpacity, useWindowDimensions, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ListingImage } from '../../src/components/ListingImage';
import { RoamverlyWordmark } from '../../src/components/RoamverlyLogo';
import { Card } from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import {
  BrandColors,
  BrandMeta,
  Radii,
  SemanticColors,
  Spacing,
  Typography,
} from '../../src/theme/tokens';

const WELCOME_BG_IMAGE =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85';

export default function WelcomeScreen() {
  const { width, height } = useWindowDimensions();
  const { replayOnboarding, apartments } = useAppState();

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <ListingImage uri={WELCOME_BG_IMAGE} style={{ width, height }} label="Bistro & Bed" />
        <View style={styles.bgOverlay} />
      </View>

      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Brand Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.wordmarkBox}>
                <RoamverlyWordmark size="md" showTagline inverted />
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  replayOnboarding();
                  router.push('/(auth)/onboarding');
                }}
                style={styles.slidesBtn}
              >
                <Ionicons name="sparkles-outline" size={13} color={BrandColors.warmGold} />
                <Text style={styles.slidesBtnText}>Intro</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.heroFeatureBlock}>
              <Text style={styles.heroHeadline}>Boutique serviced residences built for modern stays</Text>
              <View style={styles.heroPillRow}>
                <View style={styles.statPill}>
                  <Ionicons name="bed-outline" size={12} color={BrandColors.warmGold} />
                  <Text style={styles.statPillText}>
                    {apartments.length > 0 ? `${apartments.length} Curated Stays` : 'Curated Stays'}
                  </Text>
                </View>
                <View style={styles.statPill}>
                  <Ionicons name="shield-checkmark-outline" size={12} color={BrandColors.warmGold} />
                  <Text style={styles.statPillText}>Verified Owners</Text>
                </View>
                <View style={styles.statPill}>
                  <Ionicons name="lock-closed-outline" size={12} color={BrandColors.warmGold} />
                  <Text style={styles.statPillText}>Protected Payments</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Primary Sign In & Register Card */}
          <Card style={styles.authCard}>
            <Text style={styles.authHeading}>Welcome to {BrandMeta.name}</Text>
            <Text style={styles.authSub}>
              Sign in to manage bookings, message property owners, and access your digital check-in guide — or create a verified account in under a minute.
            </Text>

            <View style={styles.authBtnRow}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => router.push({ pathname: '/(auth)/login', params: { tab: 'signin' } })}
                style={styles.signInBtn}
              >
                <Ionicons name="log-in-outline" size={18} color={BrandColors.white} />
                <Text style={styles.signInText}>Sign In</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => router.push({ pathname: '/(auth)/login', params: { tab: 'signup' } })}
                style={styles.signUpBtn}
              >
                <Ionicons name="person-add-outline" size={18} color={BrandColors.white} />
                <Text style={styles.signUpText}>Register</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.replace('/(guest)/explore')}
              style={styles.exploreGuestBtn}
            >
              <Ionicons name="compass-outline" size={18} color={BrandColors.deepNavy} />
              <Text style={styles.exploreGuestText}>Browse Stays as Guest</Text>
              <Ionicons name="arrow-forward" size={15} color={BrandColors.warmGold} />
            </TouchableOpacity>
          </Card>

          {/* Clean Production Footer */}
          <View style={styles.footerRow}>
            <Text style={styles.footerBrand}>{BrandMeta.name} • {BrandMeta.tagline}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.deepNavy,
  },
  bgOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11, 13, 17, 0.72)',
  },
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    gap: 16,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  heroCard: {
    backgroundColor: 'rgba(11, 13, 17, 0.9)',
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  wordmarkBox: {
    flex: 1,
    minWidth: 0,
  },
  slidesBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  slidesBtnText: { fontSize: 12, fontWeight: '700', color: BrandColors.white },
  heroFeatureBlock: {
    gap: 10,
  },
  heroHeadline: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '800',
    color: BrandColors.white,
  },
  heroPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  statPillText: {
    fontSize: 11.5,
    color: BrandColors.ivory,
    fontWeight: '600',
  },
  authCard: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
    borderRadius: Radii.xl,
    gap: 12,
  },
  authHeading: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
  },
  authSub: {
    ...Typography.body,
    fontSize: 13.5,
    color: SemanticColors.textSecondary,
    lineHeight: 20,
  },
  authBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  signInBtn: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.deepNavy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signInText: {
    ...Typography.bodySemi,
    fontSize: 15,
    color: BrandColors.white,
  },
  signUpBtn: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.warmGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signUpText: {
    ...Typography.bodySemi,
    fontSize: 15,
    color: BrandColors.white,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: SemanticColors.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: SemanticColors.textMuted,
    letterSpacing: 0.8,
  },
  exploreGuestBtn: {
    minHeight: 46,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.ivory,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  exploreGuestText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BrandColors.deepNavy,
  },
  footerRow: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  footerBrand: {
    fontSize: 12,
    color: '#CBD5E1',
    fontWeight: '600',
    textAlign: 'center',
  },
});
