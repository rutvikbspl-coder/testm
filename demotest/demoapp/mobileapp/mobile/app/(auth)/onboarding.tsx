import React, { useRef, useState } from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ListingImage } from '../../src/components/ListingImage';
import { RoamverlyWordmark } from '../../src/components/RoamverlyLogo';
import { useAppState } from '../../src/store/AppStateContext';
import {
  BrandColors,
  Radii,
  SemanticColors,
  Shadows,
  Spacing,
  Typography,
} from '../../src/theme/tokens';

const SLIDES = [
  {
    id: 'slide_1',
    badge: 'CURATED STAYS',
    icon: 'compass-outline' as const,
    metric: '4.9★ Rated Homes',
    title: 'Find your place, wherever you go',
    subtitle:
      'Verified serviced lofts, boutique studios & workation flats with live street map search and exact distance.',
    image:
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1100&q=85',
  },
  {
    id: 'slide_2',
    badge: 'PROTECTED ESCROW',
    icon: 'shield-checkmark-outline' as const,
    metric: 'Checkout + 8h Payout',
    title: 'Every booking held safely until departure',
    subtitle:
      'Guest payments remain protected in platform escrow and transfer to the verified host 8 hours after check-out.',
    image:
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1100&q=85',
  },
  {
    id: 'slide_3',
    badge: 'HOSTING MADE EFFORTLESS',
    icon: 'home-outline' as const,
    metric: 'Calendar, Chat & Payouts',
    title: 'List spaces & welcome guests smoothly',
    subtitle:
      'Smart self check-in codes, protected live chat, dynamic calendar rates, and 24×7 Bistro & Bed concierge support.',
    image:
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1100&q=85',
  },
];

export default function OnboardingSlidesScreen() {
  const { width, height } = useWindowDimensions();
  const { completeOnboarding } = useAppState();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const safeWidth = Math.max(320, width);

  const finishOnboarding = () => {
    completeOnboarding();
    router.replace('/(auth)/welcome');
  };

  const goToSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIdx));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * safeWidth, animated: true });
  };

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: false,
      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = e.nativeEvent.contentOffset.x;
        const nextIdx = Math.round(offsetX / safeWidth);
        if (nextIdx !== index && nextIdx >= 0 && nextIdx < SLIDES.length) {
          setIndex(nextIdx);
        }
      },
    }
  );

  const isLast = index === SLIDES.length - 1;

  return (
    <View style={styles.root}>
      {/* Parallax Cross-Fading Background Layer */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {SLIDES.map((slide, idx) => {
          const inputRange = [(idx - 1) * safeWidth, idx * safeWidth, (idx + 1) * safeWidth];
          const bgOpacity = scrollX.interpolate({
            inputRange,
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          });
          const bgScale = scrollX.interpolate({
            inputRange,
            outputRange: [1.1, 1.0, 1.1],
            extrapolate: 'clamp',
          });
          return (
            <Animated.View
              key={`bg_${slide.id}`}
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: bgOpacity,
                  transform: [{ scale: bgScale }],
                },
              ]}
            >
              <ListingImage uri={slide.image} style={{ width, height }} label={slide.badge} />
            </Animated.View>
          );
        })}
        <View style={styles.scrim} />
      </View>

      <SafeAreaView style={styles.safeLayout} edges={['top', 'bottom', 'left', 'right']}>
        {/* Top Bar */}
        <View style={styles.topRow}>
          <View style={styles.logoPill}>
            <RoamverlyWordmark size="sm" />
          </View>
          <TouchableOpacity activeOpacity={0.82} onPress={finishOnboarding} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
            <Ionicons name="chevron-forward" size={14} color={BrandColors.deepNavy} />
          </TouchableOpacity>
        </View>

        {/* Full-Page Smooth 3D Perspective Carousel */}
        <Animated.ScrollView
          ref={scrollRef as any}
          horizontal
          pagingEnabled
          decelerationRate="fast"
          bounces={false}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={handleScroll}
          onMomentumScrollEnd={(e) => {
            const nextIdx = Math.round(e.nativeEvent.contentOffset.x / safeWidth);
            setIndex(Math.max(0, Math.min(SLIDES.length - 1, nextIdx)));
          }}
          style={styles.flex}
          contentContainerStyle={styles.carouselContent}
        >
          {SLIDES.map((slide, idx) => {
            const inputRange = [(idx - 1) * safeWidth, idx * safeWidth, (idx + 1) * safeWidth];

            const cardRotateY = scrollX.interpolate({
              inputRange,
              outputRange: ['16deg', '0deg', '-16deg'],
              extrapolate: 'clamp',
            });
            const cardScale = scrollX.interpolate({
              inputRange,
              outputRange: [0.88, 1, 0.88],
              extrapolate: 'clamp',
            });
            const cardTranslateY = scrollX.interpolate({
              inputRange,
              outputRange: [24, 0, 24],
              extrapolate: 'clamp',
            });
            const cardOpacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.45, 1, 0.45],
              extrapolate: 'clamp',
            });
            const badgeTranslateX = scrollX.interpolate({
              inputRange,
              outputRange: [36, 0, -36],
              extrapolate: 'clamp',
            });

            return (
              <View key={slide.id} style={[styles.slideWrap, { width: safeWidth }]}>
                <Animated.View
                  style={[
                    styles.card3dWrap,
                    {
                      opacity: cardOpacity,
                      transform: [
                        { perspective: 1000 },
                        ...(Platform.OS !== 'web' ? [{ rotateY: cardRotateY }] : []),
                        { scale: cardScale },
                        { translateY: cardTranslateY },
                      ],
                    },
                  ]}
                >
                  {/* 3D Floating Preview Frame */}
                  <View style={styles.previewFrame}>
                    <ListingImage uri={slide.image} style={styles.previewImg} label={slide.badge} />
                    <Animated.View
                      style={[
                        styles.floatingMetricPill,
                        { transform: [{ translateX: badgeTranslateX }] },
                      ]}
                    >
                      <Ionicons name={slide.icon} size={14} color={BrandColors.warmGold} />
                      <Text style={styles.floatingMetricText}>{slide.metric}</Text>
                    </Animated.View>
                  </View>

                  {/* Crisp Airbnb White Content Panel */}
                  <View style={styles.bottomCard}>
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>{slide.badge}</Text>
                    </View>
                    <Text style={styles.title}>{slide.title}</Text>
                    <Text style={styles.subtitle}>{slide.subtitle}</Text>
                  </View>
                </Animated.View>
              </View>
            );
          })}
        </Animated.ScrollView>

        {/* Footer Controls */}
        <View style={styles.footerWrap}>
          <View style={styles.dotsRow}>
            {SLIDES.map((s, idx) => {
              const inputRange = [(idx - 1) * safeWidth, idx * safeWidth, (idx + 1) * safeWidth];
              const dotWidth = scrollX.interpolate({
                inputRange,
                outputRange: [8, 28, 8],
                extrapolate: 'clamp',
              });
              const dotOpacity = scrollX.interpolate({
                inputRange,
                outputRange: [0.45, 1, 0.45],
                extrapolate: 'clamp',
              });
              return (
                <TouchableOpacity key={s.id} onPress={() => goToSlide(idx)}>
                  <Animated.View
                    style={[
                      styles.dot,
                      {
                        width: dotWidth,
                        opacity: dotOpacity,
                        backgroundColor: idx === index ? BrandColors.warmGold : BrandColors.white,
                      },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.btnRow}>
            {index > 0 ? (
              <TouchableOpacity activeOpacity={0.85} onPress={() => goToSlide(index - 1)} style={styles.backBtn}>
                <Ionicons name="arrow-back" size={18} color={BrandColors.deepNavy} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                if (isLast) {
                  finishOnboarding();
                } else {
                  goToSlide(index + 1);
                }
              }}
              style={styles.nextBtn}
            >
              <Text style={styles.nextText}>{isLast ? 'Get Started' : 'Continue'}</Text>
              <Ionicons
                name={isLast ? 'arrow-forward-circle' : 'arrow-forward'}
                size={18}
                color={BrandColors.white}
              />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#18181B',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 18, 22, 0.48)',
  },
  safeLayout: {
    flex: 1,
    justifyContent: 'space-between',
  },
  flex: {
    flex: 1,
  },
  carouselContent: {
    alignItems: 'center',
  },
  slideWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  card3dWrap: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: BrandColors.white,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: SemanticColors.border,
    ...Shadows.floating,
  },
  previewFrame: {
    position: 'relative',
    width: '100%',
    height: 220,
    backgroundColor: SemanticColors.surfaceMuted,
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  floatingMetricPill: {
    position: 'absolute',
    left: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    ...Shadows.card,
  },
  floatingMetricText: {
    fontSize: 12,
    fontWeight: '800',
    color: BrandColors.deepNavy,
  },
  bottomCard: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    gap: 8,
  },
  badgePill: {
    alignSelf: 'flex-start',
    backgroundColor: SemanticColors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.border,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: BrandColors.deepNavy,
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    color: BrandColors.deepNavy,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: SemanticColors.textSecondary,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
  },
  logoPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    flexShrink: 1,
    minWidth: 0,
    ...Shadows.card,
  },
  skipBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: SemanticColors.border,
    ...Shadows.card,
  },
  skipText: { fontSize: 13, fontWeight: '700', color: BrandColors.deepNavy },
  footerWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    paddingTop: Spacing.xs,
    gap: Spacing.sm,
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.warmGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Shadows.floating,
  },
  nextText: { ...Typography.bodySemi, color: BrandColors.white, fontSize: 15 },
});
