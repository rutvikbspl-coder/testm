import React, { useRef, useState } from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ListingImage } from '../../src/components/ListingImage';
import { RoamverlyWordmark } from '../../src/components/RoamverlyLogo';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const SLIDES = [
  {
    id: 'slide_1',
    badge: 'CURATED STAYS',
    title: 'Find your place, wherever you go',
    subtitle:
      'Verified serviced lofts, boutique studios & workation flats ready for seamless stays.',
    image:
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'slide_2',
    badge: 'ADMIN ESCROW PROTECTION',
    title: 'Every booking held safely until check-out',
    subtitle:
      'Payments stay protected in Bistro & Bed Escrow and release to the Owner 8 hours after departure.',
    image:
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'slide_3',
    badge: 'BISTRO & BED OWNERS',
    title: 'Flexible property management with full control',
    subtitle:
      'Custom calendar rates, Aadhaar & PAN verification, unit mapping & instant guest reach-out.',
    image:
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
  },
];

export default function OnboardingSlidesScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useAppState();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const finishOnboarding = () => {
    completeOnboarding();
    router.replace('/(auth)/welcome');
  };

  const goToSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIdx));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
  };

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: false,
      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = e.nativeEvent.contentOffset.x;
        const nextIdx = Math.round(offsetX / Math.max(1, width));
        if (nextIdx !== index && nextIdx >= 0 && nextIdx < SLIDES.length) {
          setIndex(nextIdx);
        }
      },
    }
  );

  const isLast = index === SLIDES.length - 1;
  const footerClearance = Math.max(110, insets.bottom + 104);
  const headerClearance = Math.max(76, insets.top + 68);

  return (
    <View style={styles.root}>
      {/* Horizontal touch-swipeable full-screen slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onMomentumScrollEnd={(e) => {
          const nextIdx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
          setIndex(Math.max(0, Math.min(SLIDES.length - 1, nextIdx)));
        }}
        style={styles.flex}
      >
        {SLIDES.map((slide) => (
          <View key={slide.id} style={[styles.slideWrap, { width, minHeight: height }]}>
            <ListingImage
              uri={slide.image}
              style={{ position: 'absolute', top: 0, left: 0, width, height }}
              label={slide.badge}
            />
            <View style={styles.bottomBand} pointerEvents="none" />
            <View
              style={[
                styles.slideContentContainer,
                {
                  paddingTop: headerClearance,
                  paddingBottom: footerClearance,
                },
              ]}
            >
              <View style={styles.bottomCard}>
                <View style={styles.badgePill}>
                  <Text style={styles.badgeText}>{slide.badge}</Text>
                </View>
                <Text style={styles.title}>{slide.title}</Text>
                <Text style={styles.subtitle}>{slide.subtitle}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Floating Header (Logo + Skip) */}
      <SafeAreaView pointerEvents="box-none" style={styles.topHeader} edges={['top']}>
        <View style={styles.topRow}>
          <View style={styles.logoPill}>
            <RoamverlyWordmark size="sm" inverted />
          </View>
          <TouchableOpacity onPress={finishOnboarding} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
            <Ionicons name="chevron-forward" size={14} color={BrandColors.warmGold} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Floating Footer (Animated Dots + Back / Next / Get Started) */}
      <SafeAreaView pointerEvents="box-none" style={styles.footerWrap} edges={['bottom']}>
        <View style={styles.dotsRow}>
          {SLIDES.map((s, idx) => {
            const inputRange = [(idx - 1) * width, idx * width, (idx + 1) * width];
            const dotWidth = scrollX.interpolate({
              inputRange,
              outputRange: [8, 26, 8],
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
            <TouchableOpacity onPress={() => goToSlide(index - 1)} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={18} color={BrandColors.white} />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={() => {
              if (isLast) {
                finishOnboarding();
              } else {
                goToSlide(index + 1);
              }
            }}
            style={styles.nextBtn}
          >
            <Text style={styles.nextText}>{isLast ? 'Get Started' : 'Next'}</Text>
            <Ionicons
              name={isLast ? 'arrow-forward-circle' : 'arrow-forward'}
              size={18}
              color={BrandColors.white}
            />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.deepNavy,
  },
  flex: {
    flex: 1,
  },
  slideWrap: {
    flex: 1,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  bottomBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '52%',
    backgroundColor: 'rgba(11, 13, 17, 0.56)',
  },
  slideContentContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
  },
  bottomCard: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: 'rgba(11, 13, 17, 0.92)',
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(233, 30, 90, 0.4)',
    gap: 6,
  },
  badgePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(233, 30, 90, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F9A8D4',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    color: BrandColors.white,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '400',
    color: '#E4E4E7',
  },
  topHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logoPill: {
    backgroundColor: 'rgba(11, 13, 17, 0.84)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    flexShrink: 1,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(11, 13, 17, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(233, 30, 90, 0.65)',
  },
  skipText: { fontSize: 13, fontWeight: '700', color: BrandColors.white },
  footerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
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
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(11, 13, 17, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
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
  },
  nextText: { ...Typography.bodySemi, color: BrandColors.white, fontSize: 15 },
});
