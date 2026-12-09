import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppState } from '../store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';

export function ToastAndPushOverlay() {
  const { activeToast, dismissToast } = useAppState();
  const slideY = useRef(new Animated.Value(-110)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!activeToast) return;

    slideY.setValue(-110);
    opacity.setValue(0);

    Animated.parallel([
      Animated.spring(slideY, {
        toValue: 0,
        tension: 65,
        friction: 10,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slideY, {
          toValue: -110,
          duration: 220,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start(() => dismissToast());
    }, 3800);

    return () => clearTimeout(timer);
  }, [activeToast?.id]);

  if (!activeToast) return null;

  const iconName: keyof typeof Ionicons.glyphMap =
    activeToast.tone === 'success'
      ? 'checkmark-circle'
      : activeToast.tone === 'warning'
      ? 'alarm'
      : activeToast.tone === 'danger'
      ? 'alert-circle'
      : 'notifications';

  const accent =
    activeToast.tone === 'success'
      ? SemanticColors.success
      : activeToast.tone === 'warning'
      ? BrandColors.warmGold
      : activeToast.tone === 'danger'
      ? SemanticColors.danger
      : '#60A5FA';

  return (
    <View pointerEvents="box-none" style={styles.overlayRoot}>
      <Animated.View
        style={[
          styles.toastCard,
          {
            borderLeftColor: accent,
            opacity,
            transform: [{ translateY: slideY }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={() => {
            const link = activeToast.deepLink;
            dismissToast();
            if (link) router.push(link as never);
          }}
          style={styles.toastMain}
        >
          <View style={[styles.iconWrap, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
            <Ionicons name={iconName} size={20} color={accent} />
          </View>
          <View style={styles.copy}>
            <View style={styles.topLine}>
              <Text style={styles.appTag}>BISTRO &amp; BED</Text>
              <Text style={styles.nowTag}>now</Text>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {activeToast.title}
            </Text>
            <Text style={styles.body} numberOfLines={2}>
              {activeToast.message}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity onPress={dismissToast} style={styles.closeBtn}>
          <Ionicons name="close" size={16} color="#CBD5E1" />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 52 : 16,
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastCard: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.deepNavy,
    borderRadius: Radii.lg,
    borderLeftWidth: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  toastMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1 },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  appTag: { fontSize: 10, fontWeight: '800', color: BrandColors.warmGold, letterSpacing: 0.8 },
  nowTag: { fontSize: 10, color: '#94A3B8' },
  title: { ...Typography.bodySemi, color: BrandColors.white, marginTop: 1 },
  body: { fontSize: 12, color: '#E2E8F0', lineHeight: 16, marginTop: 1 },
  closeBtn: { padding: 6, marginLeft: 4 },
});
