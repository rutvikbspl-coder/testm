import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RoamverlyMark } from './RoamverlyLogo';
import { useAppState } from '../store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';

export function ToastAndPushOverlay() {
  const { activeToast, dismissToast, activeConfirm, resolveConfirm } = useAppState();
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

  const confirmElement = activeConfirm ? (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={() => resolveConfirm(false)}
    >
      <Pressable style={styles.modalBackdrop} onPress={() => resolveConfirm(false)}>
        <Pressable style={styles.confirmCard} onPress={() => undefined}>
          <View
            style={[
              styles.confirmIconWrap,
              {
                backgroundColor:
                  activeConfirm.tone === 'danger'
                    ? SemanticColors.dangerSoft
                    : activeConfirm.tone === 'warning'
                    ? SemanticColors.warningSoft
                    : BrandColors.warmGoldSoft,
              },
            ]}
          >
            <Ionicons
              name={
                activeConfirm.tone === 'danger'
                  ? 'alert-circle-outline'
                  : activeConfirm.tone === 'warning'
                  ? 'warning-outline'
                  : 'help-circle-outline'
              }
              size={24}
              color={
                activeConfirm.tone === 'danger'
                  ? SemanticColors.danger
                  : activeConfirm.tone === 'warning'
                  ? SemanticColors.warning
                  : BrandColors.warmGoldDark
              }
            />
          </View>
          <Text style={styles.confirmTitle}>{activeConfirm.title}</Text>
          <Text style={styles.confirmMessage}>{activeConfirm.message}</Text>
          <View style={styles.confirmActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => resolveConfirm(false)}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelBtnText}>{activeConfirm.cancelText || 'Cancel'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => resolveConfirm(true)}
              style={[
                styles.confirmBtn,
                activeConfirm.tone === 'danger'
                  ? { backgroundColor: SemanticColors.danger }
                  : activeConfirm.tone === 'warning'
                  ? { backgroundColor: SemanticColors.warning }
                  : { backgroundColor: BrandColors.deepNavy },
              ]}
            >
              <Text style={styles.confirmBtnText}>
                {activeConfirm.confirmText || 'Confirm'}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  ) : null;

  if (!activeToast && !confirmElement) return null;

  const iconName: keyof typeof Ionicons.glyphMap =
    activeToast?.tone === 'success'
      ? 'checkmark-circle'
      : activeToast?.tone === 'warning'
      ? 'alarm'
      : activeToast?.tone === 'danger'
      ? 'alert-circle'
      : 'notifications';

  const accent =
    activeToast?.tone === 'success'
      ? SemanticColors.success
      : activeToast?.tone === 'warning'
      ? BrandColors.warmGold
      : activeToast?.tone === 'danger'
      ? SemanticColors.danger
      : '#60A5FA';

  return (
    <>
      {confirmElement}
      {activeToast ? (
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
              <View style={styles.logoBadgeWrap}>
                <RoamverlyMark size={40} variant="navy" />
                <View style={[styles.statusDot, { backgroundColor: accent }]}>
                  <Ionicons name={iconName} size={10} color={BrandColors.white} />
                </View>
              </View>
              <View style={styles.copy}>
                <View style={styles.topLine}>
                  <Text style={styles.appTag}>BISTRO &amp; BED</Text>
                  <Text style={styles.nowTag}>now</Text>
                </View>
                <Text style={styles.title} numberOfLines={1}>
                  {activeToast.title}
                </Text>
                <Text style={styles.body} numberOfLines={3}>
                  {activeToast.message}
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={dismissToast} style={styles.closeBtn}>
              <Ionicons name="close" size={16} color={SemanticColors.textSecondary} />
            </TouchableOpacity>
          </Animated.View>
        </View>
      ) : null}
    </>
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
    backgroundColor: BrandColors.white,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    borderLeftWidth: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  toastMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadgeWrap: {
    position: 'relative',
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BrandColors.white,
  },
  copy: { flex: 1 },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  appTag: { fontSize: 10, fontWeight: '800', color: SemanticColors.textSecondary, letterSpacing: 0.8 },
  nowTag: { fontSize: 10, color: SemanticColors.textMuted },
  title: { ...Typography.bodySemi, color: BrandColors.deepNavy, marginTop: 1 },
  body: { fontSize: 12, color: SemanticColors.textSecondary, lineHeight: 16, marginTop: 1 },
  closeBtn: { padding: 6, marginLeft: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 17, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: BrandColors.white,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: SemanticColors.border,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  confirmIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  confirmTitle: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
    textAlign: 'center',
  },
  confirmMessage: {
    ...Typography.body,
    color: SemanticColors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    ...Typography.bodySemi,
    color: BrandColors.deepNavy,
  },
  confirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    ...Typography.bodySemi,
    color: BrandColors.white,
  },
});
