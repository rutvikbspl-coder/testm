import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  TextInputProps,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  BrandColors,
  BrandMeta,
  SemanticColors,
  Spacing,
  Radii,
  Typography,
  Shadows,
} from '../theme/tokens';
import { useAppState } from '../store/AppStateContext';

export function ScreenWrapper({
  children,
  scroll = true,
  padded = true,
  keyboardAvoid = false,
  backgroundColor = SemanticColors.background,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  keyboardAvoid?: boolean;
  backgroundColor?: string;
  footer?: React.ReactNode;
}) {
  const content = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        padded && styles.scrollPad,
        styles.scrollGrow,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.pad]}>{children}</View>
  );

  const inner = (
    <View style={[styles.flex, { backgroundColor }]}>
      {content}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor }]} edges={['top', 'left', 'right', 'bottom']}>
      {keyboardAvoid ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

export function DemoBanner({
  roleLabel,
  note = 'Verified stays, escrow protection & direct support',
  onSwitchRole,
}: {
  roleLabel: string;
  note?: string;
  onSwitchRole?: () => void;
}) {
  const { currentUser, confirmAction } = useAppState();
  const cleanLabel = roleLabel.replace(/^DEMO\s*•?\s*/i, '').trim();
  const cleanNote = note.toLowerCase().includes('sample data')
    ? 'Verified stays, escrow protection & direct support'
    : note;

  return (
    <View style={styles.demoBanner}>
      <View style={styles.demoLeft}>
        <View style={styles.demoPill}>
          <Text style={styles.demoPillText}>
            B&amp;B • {cleanLabel}
          </Text>
        </View>
        <Text style={styles.demoNote} numberOfLines={1}>
          {cleanNote}
        </Text>
      </View>
      {onSwitchRole ? (
        <TouchableOpacity
          hitSlop={8}
          onPress={() => {
            if (currentUser) {
              void confirmAction({
                title: 'Sign Out',
                message: 'Are you sure you want to sign out of Bistro & Bed?',
                confirmText: 'Sign Out',
                tone: 'danger',
                onConfirm: onSwitchRole,
              });
            } else {
              onSwitchRole();
            }
          }}
        >
          <Text style={styles.demoSwitch}>{currentUser ? 'Sign Out' : 'Sign In'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="arrow-back" size={20} color={BrandColors.deepNavy} />
          </TouchableOpacity>
        ) : null}
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSub} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightAction ? <View>{rightAction}</View> : null}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.86} onPress={onPress} style={[styles.card, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({
  label,
  bg = SemanticColors.surfaceMuted,
  fg = BrandColors.deepNavy,
  icon,
}: {
  label: string;
  bg?: string;
  fg?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'gold' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const bg =
    variant === 'primary'
      ? BrandColors.deepNavy
      : variant === 'gold'
      ? BrandColors.warmGold
      : variant === 'danger'
      ? SemanticColors.danger
      : variant === 'outline'
      ? BrandColors.white
      : 'transparent';
  const fg =
    variant === 'primary' || variant === 'danger' || variant === 'gold'
      ? BrandColors.white
      : BrandColors.deepNavy;
  const borderColor =
    variant === 'outline' ? SemanticColors.borderStrong : 'transparent';

  const height = size === 'sm' ? 38 : size === 'lg' ? 52 : 46;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.btn,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1 : 0,
          height,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={fg} /> : null}
          <Text style={[styles.btnText, { color: fg, fontSize: size === 'sm' ? 13 : 15 }]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

export function InputField({
  label,
  error,
  rightSlot,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <View style={styles.inputGroup}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <View style={[styles.inputBox, error ? styles.inputErrorBox : null]}>
        <TextInput
          placeholderTextColor={SemanticColors.textMuted}
          style={styles.inputText}
          {...props}
        />
        {rightSlot}
      </View>
      {error ? <Text style={styles.inputErrorText}>{error}</Text> : null}
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  actionTitle,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={icon} size={28} color={BrandColors.deepNavy} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMsg}>{message}</Text>
      {actionTitle && onAction ? (
        <Button title={actionTitle} onPress={onAction} size="sm" style={{ marginTop: 12 }} />
      ) : null}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function StatusBanner({
  tone = 'success',
  message,
  onDismiss,
}: {
  tone?: 'success' | 'info' | 'warning' | 'danger';
  message: string;
  onDismiss?: () => void;
}) {
  const palette =
    tone === 'success'
      ? { bg: SemanticColors.successSoft, fg: SemanticColors.success, icon: 'checkmark-circle' as const }
      : tone === 'warning'
      ? { bg: SemanticColors.warningSoft, fg: SemanticColors.warning, icon: 'alert-circle' as const }
      : tone === 'danger'
      ? { bg: SemanticColors.dangerSoft, fg: SemanticColors.danger, icon: 'close-circle' as const }
      : { bg: SemanticColors.infoSoft, fg: SemanticColors.info, icon: 'information-circle' as const };

  return (
    <View style={[styles.statusBanner, { backgroundColor: palette.bg, borderColor: palette.fg }]}>
      <Ionicons name={palette.icon} size={18} color={palette.fg} />
      <Text style={[styles.statusBannerText, { color: palette.fg }]}>{message}</Text>
      {onDismiss ? (
        <TouchableOpacity onPress={onDismiss} hitSlop={8}>
          <Ionicons name="close" size={16} color={palette.fg} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 10,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
}) {
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <TouchableOpacity
          onPress={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          style={[styles.stepperBtn, value <= min && styles.stepperDisabled]}
        >
          <Ionicons name="remove" size={16} color={BrandColors.deepNavy} />
        </TouchableOpacity>
        <Text style={styles.stepperValue}>{value}</Text>
        <TouchableOpacity
          onPress={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          style={[styles.stepperBtn, value >= max && styles.stepperDisabled]}
        >
          <Ionicons name="add" size={16} color={BrandColors.deepNavy} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function AccountRequiredGate({
  title = 'Account Required',
  message = 'Register a new account or sign in first to continue with this activity.',
  redirectPath,
}: {
  title?: string;
  message?: string;
  redirectPath?: string;
}) {
  return (
    <Card style={{ margin: Spacing.lg, gap: 12, padding: Spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: BrandColors.warmGoldSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="person-circle-outline" size={24} color={BrandColors.warmGoldDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.h3, { color: BrandColors.deepNavy }]}>{title}</Text>
          <Text style={[Typography.caption, { color: SemanticColors.textSecondary, marginTop: 2 }]}>
            {message}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button
          title="Register First"
          variant="gold"
          size="sm"
          icon="person-add-outline"
          onPress={() =>
            router.push({
              pathname: '/(auth)/login',
              params: { tab: 'signup', ...(redirectPath ? { redirect: redirectPath } : {}) },
            })
          }
          style={{ flex: 1, minWidth: 130 }}
        />
        <Button
          title="Sign In"
          variant="outline"
          size="sm"
          icon="log-in-outline"
          onPress={() =>
            router.push({
              pathname: '/(auth)/login',
              params: { tab: 'signin', ...(redirectPath ? { redirect: redirectPath } : {}) },
            })
          }
          style={{ flex: 1, minWidth: 110 }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: Spacing.lg },
  scrollPad: { padding: Spacing.lg, paddingBottom: 40 },
  scrollGrow: { flexGrow: 1 },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: BrandColors.white,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.white,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    gap: 8,
  },
  demoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  demoPill: {
    backgroundColor: BrandColors.warmGoldSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  demoPillText: {
    color: BrandColors.warmGoldDark,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  demoNote: {
    color: SemanticColors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
    flex: 1,
  },
  demoSwitch: {
    color: BrandColors.warmGoldDark,
    fontSize: 12,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: BrandColors.white,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: { flex: 1 },
  headerTitle: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
  },
  headerSub: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
    marginTop: 1,
  },
  card: {
    backgroundColor: BrandColors.white,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    ...Shadows.card,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    gap: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  btnText: {
    fontWeight: '700',
  },
  inputGroup: { marginBottom: Spacing.md },
  inputLabel: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
  },
  inputErrorBox: { borderColor: SemanticColors.danger },
  inputText: {
    flex: 1,
    color: BrandColors.charcoal,
    fontSize: 14,
    paddingVertical: 10,
  },
  inputErrorText: {
    color: SemanticColors.danger,
    fontSize: 12,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
  },
  sectionAction: {
    ...Typography.bodySemi,
    color: BrandColors.warmGoldDark,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    ...Typography.h3,
    color: BrandColors.deepNavy,
    textAlign: 'center',
  },
  emptyMsg: {
    ...Typography.body,
    color: SemanticColors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
  },
  divider: {
    height: 1,
    backgroundColor: SemanticColors.border,
    marginVertical: Spacing.md,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  stepperLabel: {
    ...Typography.bodyMedium,
    color: BrandColors.charcoal,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepperBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  stepperDisabled: { opacity: 0.35 },
  stepperValue: {
    ...Typography.h3,
    color: BrandColors.deepNavy,
    minWidth: 20,
    textAlign: 'center',
  },
});

