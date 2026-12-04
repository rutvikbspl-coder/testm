import { Platform } from 'react-native';

export const BrandColors = {
  deepNavy: '#14213D',
  deepNavyLight: '#1E3158',
  warmGold: '#E9A23B',
  warmGoldSoft: '#FDF3E1',
  warmGoldDark: '#C47F1B',
  ivory: '#F8F7F2',
  white: '#FFFFFF',
  charcoal: '#182230',
} as const;

export const SemanticColors = {
  background: BrandColors.ivory,
  surface: BrandColors.white,
  surfaceMuted: '#EFECE4',
  textPrimary: BrandColors.charcoal,
  textSecondary: '#546072',
  textMuted: '#7C8798',
  border: '#E2DFD5',
  borderStrong: '#CCC7B8',
  success: '#177E58',
  successSoft: '#E3F5ED',
  warning: '#B86B00',
  warningSoft: '#FFF3DC',
  danger: '#C63636',
  dangerSoft: '#FDEAEA',
  info: '#1D5BBF',
  infoSoft: '#E8F0FE',
  overlay: 'rgba(20, 33, 61, 0.52)',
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
  name: 'Roamverly',
  pronunciation: 'roam-ver-lee',
  tagline: 'Find your place, wherever you go.',
  supportEmail: 'support@roamverly.example',
  supportPhone: '+91 80 4123 9900 (09:00–21:00 IST)',
  commissionFixedPaise: 100000, // INR 1,000 fixed commission per Option 1 spec
} as const;

