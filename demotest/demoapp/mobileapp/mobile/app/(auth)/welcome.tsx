import React, { useState } from 'react';
import { ScrollView, View, Text, TouchableOpacity, useWindowDimensions, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ListingImage } from '../../src/components/ListingImage';
import { RoamverlyWordmark } from '../../src/components/RoamverlyLogo';
import { Badge, Card, StatusBanner } from '../../src/components/UI';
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
  const {
    loginAsDemoRole,
    appMode,
    setAppMode,
    liveApiConnected,
    resetDemoData,
    replayOnboarding,
    apartments,
    bookings,
  } = useAppState();
  const [resetNotice, setResetNotice] = useState(false);
  const [showDemoRoles, setShowDemoRoles] = useState(false);

  const handleDemo = (role: 'guest' | 'host' | 'admin') => {
    setAppMode('demo');
    loginAsDemoRole(role);
    if (role === 'guest') router.replace('/(guest)/explore');
    else if (role === 'host') router.replace('/(host)/dashboard');
    else router.replace('/(admin)/payments');
  };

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
        {/* Compact Brand Hero */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <RoamverlyWordmark size="md" showTagline inverted />
            <TouchableOpacity
              onPress={() => {
                replayOnboarding();
                router.push('/(auth)/onboarding');
              }}
              style={styles.slidesBtn}
            >
              <Ionicons name="images-outline" size={13} color={BrandColors.warmGold} />
              <Text style={styles.slidesBtnText}>Intro</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroBottomRow}>
            <Text style={styles.heroStats}>
              {apartments.length} Live Stays • {appMode === 'live' ? (liveApiConnected ? 'MongoDB API Connected' : 'Live API') : `${bookings.length} Demo Bookings`}
            </Text>
            <View style={styles.modeSwitchRow}>
              <TouchableOpacity
                onPress={() => setAppMode('live')}
                style={[styles.modeChip, appMode === 'live' && styles.modeChipActive]}
              >
                <Text style={[styles.modeChipText, appMode === 'live' && styles.modeChipTextActive]}>
                  Live DB
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setAppMode('demo')}
                style={[styles.modeChip, appMode === 'demo' && styles.modeChipActive]}
              >
                <Text style={[styles.modeChipText, appMode === 'demo' && styles.modeChipTextActive]}>
                  Demo
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {resetNotice ? (
          <StatusBanner
            tone="success"
            message="Demo data reset to defaults."
            onDismiss={() => setResetNotice(false)}
          />
        ) : null}

        {/* Primary Auth Card: Sign In & Register First */}
        <Card style={styles.authCard}>
          <Text style={styles.authHeading}>Sign in or create account</Text>
          <Text style={styles.authSub}>
            Sign in with your account or register first to save stays, book properties, message owners &amp; access check-in guides.
          </Text>
          <View style={styles.authBtnRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => router.push({ pathname: '/(auth)/login', params: { tab: 'signin' } })}
              style={styles.signInBtn}
            >
              <Ionicons name="log-in-outline" size={17} color={BrandColors.white} />
              <Text style={styles.signInText}>Sign In</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => router.push({ pathname: '/(auth)/login', params: { tab: 'signup' } })}
              style={styles.signUpBtn}
            >
              <Ionicons name="person-add-outline" size={17} color={BrandColors.white} />
              <Text style={styles.signUpText}>Register</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.replace('/(guest)/explore')}
            style={styles.exploreGuestBtn}
          >
            <Ionicons name="compass-outline" size={17} color={BrandColors.deepNavy} />
            <Text style={styles.exploreGuestText}>
              Explore Live Stays First (Account required to book or message)
            </Text>
          </TouchableOpacity>
        </Card>

        {/* Secondary Collapsible Offline Demo Launchers */}
        <View style={styles.demoSection}>
          <TouchableOpacity
            onPress={() => setShowDemoRoles((v) => !v)}
            style={styles.demoHeader}
          >
            <Text style={styles.demoTitle}>Quick Demo Roles (Offline Preview)</Text>
            <View style={styles.demoBadge}>
              <Text style={styles.demoBadgeText}>{showDemoRoles ? 'HIDE' : 'SHOW'}</Text>
            </View>
          </TouchableOpacity>

          {showDemoRoles ? (
            <>
              <Card onPress={() => handleDemo('guest')} style={styles.roleCard}>
                <View style={styles.roleRow}>
                  <View style={[styles.roleIcon, { backgroundColor: BrandColors.deepNavy }]}>
                    <Ionicons name="compass-outline" size={19} color={BrandColors.warmGold} />
                  </View>
                  <View style={styles.roleBody}>
                    <View style={styles.roleTopLine}>
                      <Text style={styles.roleName}>Guest • Aarav Kulkarni</Text>
                      <Badge label="GUEST" bg={BrandColors.warmGoldSoft} fg={BrandColors.warmGoldDark} />
                    </View>
                    <Text style={styles.roleDesc} numberOfLines={1}>
                      Pro Guest 10% Off, Google Map nearest search &amp; checkout
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
                </View>
              </Card>

              <Card onPress={() => handleDemo('host')} style={styles.roleCard}>
                <View style={styles.roleRow}>
                  <View style={[styles.roleIcon, { backgroundColor: BrandColors.warmGoldSoft }]}>
                    <Ionicons name="key-outline" size={19} color={BrandColors.deepNavy} />
                  </View>
                  <View style={styles.roleBody}>
                    <View style={styles.roleTopLine}>
                      <Text style={styles.roleName}>Owner • Meera Nair</Text>
                      <Badge label="OWNER" bg={SemanticColors.infoSoft} fg={SemanticColors.info} />
                    </View>
                    <Text style={styles.roleDesc} numberOfLines={1}>
                      Custom listings, dynamic rates, reach-out &amp; +8h Escrow payouts
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
                </View>
              </Card>

              <Card onPress={() => handleDemo('admin')} style={styles.roleCard}>
                <View style={styles.roleRow}>
                  <View style={[styles.roleIcon, { backgroundColor: '#E7ECF3' }]}>
                    <Ionicons name="lock-closed-outline" size={19} color={BrandColors.deepNavy} />
                  </View>
                  <View style={styles.roleBody}>
                    <View style={styles.roleTopLine}>
                      <Text style={styles.roleName}>Admin • Finance Viewer</Text>
                      <Badge label="READ-ONLY" bg={SemanticColors.surfaceMuted} fg={BrandColors.deepNavy} />
                    </View>
                    <Text style={styles.roleDesc} numberOfLines={1}>
                      Admin Escrow balance, commission &amp; 8h settlement audit
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
                </View>
              </Card>
            </>
          ) : null}
        </View>

        {/* Bottom Utility Bar */}
        <View style={styles.footerRow}>
          <TouchableOpacity
            onPress={() => {
              resetDemoData();
              setResetNotice(true);
            }}
            style={styles.resetPill}
          >
            <Ionicons name="refresh-outline" size={13} color={BrandColors.deepNavy} />
            <Text style={styles.resetText}>Reset Demo Data</Text>
          </TouchableOpacity>
          <Text style={styles.footerBrand}>{BrandMeta.name} Demo</Text>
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
    backgroundColor: 'rgba(11, 13, 17, 0.74)',
  },
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: 10,
  },
  heroCard: {
    backgroundColor: 'rgba(11, 13, 17, 0.92)',
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(233, 30, 90, 0.35)',
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  slidesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  slidesBtnText: { fontSize: 11, fontWeight: '700', color: BrandColors.warmGold },
  heroBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroStats: {
    fontSize: 11.5,
    color: '#CBD5E1',
    fontWeight: '600',
    flexShrink: 1,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  modeChipActive: {
    backgroundColor: BrandColors.warmGold,
  },
  modeChipText: {
    color: BrandColors.ivory,
    fontSize: 11,
    fontWeight: '700',
  },
  modeChipTextActive: {
    color: BrandColors.white,
  },
  authCard: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: 6,
  },
  authHeading: {
    ...Typography.h3,
    color: BrandColors.deepNavy,
  },
  authSub: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
    lineHeight: 17,
  },
  authBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  signInBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.deepNavy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  signInText: {
    ...Typography.bodySemi,
    color: BrandColors.white,
  },
  signUpBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.warmGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  signUpText: {
    ...Typography.bodySemi,
    color: BrandColors.white,
  },
  exploreGuestBtn: {
    marginTop: 4,
    paddingVertical: 11,
    paddingHorizontal: 12,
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
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.deepNavy,
    flexShrink: 1,
  },
  demoSection: {
    gap: 8,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  demoTitle: {
    ...Typography.h3,
    color: BrandColors.white,
  },
  demoBadge: {
    backgroundColor: BrandColors.warmGoldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  demoBadgeText: {
    color: BrandColors.warmGoldDark,
    fontSize: 10,
    fontWeight: '800',
  },
  roleCard: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleIcon: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBody: {
    flex: 1,
  },
  roleTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  roleName: {
    ...Typography.bodySemi,
    color: BrandColors.deepNavy,
    flexShrink: 1,
  },
  roleDesc: {
    fontSize: 11.5,
    color: SemanticColors.textSecondary,
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  resetText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BrandColors.deepNavy,
  },
  footerBrand: {
    fontSize: 11.5,
    color: '#CBD5E1',
    fontWeight: '600',
  },
});
