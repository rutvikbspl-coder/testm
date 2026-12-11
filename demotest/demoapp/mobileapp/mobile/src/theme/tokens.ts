import { Platform } from 'react-native';

export const BrandColors = {
  deepNavy: '#222222',
  deepNavyLight: '#383838',
  warmGold: '#FF385C',
  warmGoldSoft: '#FFF0F2',
  warmGoldDark: '#E00B41',
  ivory: '#F7F7F7',
  white: '#FFFFFF',
  charcoal: '#222222',
} as const;

export const SemanticColors = {
  background: '#FFFFFF',
  surface: BrandColors.white,
  surfaceMuted: '#F7F7F7',
  textPrimary: BrandColors.charcoal,
  textSecondary: '#717171',
  textMuted: '#717171',
  border: '#EBEBEB',
  borderStrong: '#DDDDDD',
  success: '#008A05',
  successSoft: '#EBF9EE',
  warning: '#C13515',
  warningSoft: '#FFF5F2',
  danger: '#C13515',
  dangerSoft: '#FFF0ED',
  info: '#1D5BBF',
  infoSoft: '#EDF4FF',
  overlay: 'rgba(34, 34, 34, 0.56)',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const Typography = {
  hero: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const, letterSpacing: -0.4 },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.2 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '700' as const },
  h3: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: '500' as const },
  bodySemi: { fontSize: 14, lineHeight: 20, fontWeight: '600' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.3 },
};

export const Shadows = {
  card: Platform.select({
    ios: {
      shadowColor: BrandColors.deepNavy,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: {
      elevation: 3,
    },
    default: {
      shadowColor: BrandColors.deepNavy,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
  }),
  floating: Platform.select({
    ios: {
      shadowColor: BrandColors.deepNavy,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.16,
      shadowRadius: 18,
    },
    android: {
      elevation: 6,
    },
    default: {
      shadowColor: BrandColors.deepNavy,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.16,
      shadowRadius: 18,
    },
  }),
};

export const BrandMeta = {
  name: 'Bistro & Bed',
  pronunciation: 'bistro-and-bed',
  tagline: 'B&B • Curated stays, coffee & city comfort.',
  supportEmail: 'support@bistroandbed.example',
  supportPhone: '+91 80 4123 9900 (09:00–21:00 IST)',
  commissionFixedPaise: 100000, // INR 1,000 flat platform service fee per settled stay
} as const;

