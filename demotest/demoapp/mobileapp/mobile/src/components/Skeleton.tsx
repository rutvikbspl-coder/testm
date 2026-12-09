import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View, ViewStyle } from 'react-native';
import { BrandColors, Radii, SemanticColors, Shadows, Spacing } from '../theme/tokens';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = Radii.sm,
  style,
}: {
  width?: number | `${number}%` | '100%';
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}) {
  const pulse = useRef(new Animated.Value(0.42)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0.42,
          duration: 750,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: '#E2E8F0',
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function ApartmentCardSkeleton() {
  return (
    <View style={styles.card}>
      <SkeletonBox width="100%" height={190} borderRadius={0} />
      <View style={styles.body}>
        <View style={styles.rowBetween}>
          <SkeletonBox width="45%" height={12} />
          <SkeletonBox width={64} height={14} borderRadius={Radii.pill} />
        </View>
        <SkeletonBox width="78%" height={20} style={{ marginTop: 10 }} />
        <SkeletonBox width="62%" height={13} style={{ marginTop: 8 }} />
        <View style={styles.footer}>
          <SkeletonBox width={110} height={22} />
          <SkeletonBox width={90} height={14} />
        </View>
      </View>
    </View>
  );
}

export function PropertyFeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }).map((_, idx) => (
        <ApartmentCardSkeleton key={`apt_skel_${idx}`} />
      ))}
    </View>
  );
}

export function AnimatedPropertyCard({
  index = 0,
  children,
}: {
  index?: number;
  children: React.ReactNode;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;
  const scale = useRef(new Animated.Value(0.985)).current;

  useEffect(() => {
    const delay = Math.min(index, 6) * 55;
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 280,
        delay,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 300,
        delay,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 70,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [index, opacity, translateY, scale]);

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY }, { scale }],
      }}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: BrandColors.white,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
    ...Shadows.card,
  },
  body: {
    padding: Spacing.lg,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
});

