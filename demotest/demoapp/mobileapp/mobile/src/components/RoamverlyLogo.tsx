import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Path, Circle, Line } from 'react-native-svg';
import { BrandColors, BrandMeta } from '../theme/tokens';

interface RoamverlyMarkProps {
  size?: number;
  variant?: 'navy' | 'light';
}

/**
 * Original Roamverly emblem: a geometric rooftop arch framing a compass star & keyhole.
 */
export function RoamverlyMark({ size = 40, variant = 'navy' }: RoamverlyMarkProps) {
  const bg = variant === 'navy' ? BrandColors.deepNavy : BrandColors.white;
  const stroke = variant === 'navy' ? BrandColors.ivory : BrandColors.deepNavy;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Rect width="64" height="64" rx="16" fill={bg} />
      {/* Rooftop arch */}
      <Path
        d="M14 31L32 15L50 31V48C50 49.6569 48.6569 51 47 51H17C15.3431 51 14 49.6569 14 48V31Z"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Warm gold compass horizon + pin */}
      <Circle cx="32" cy="33" r="8" fill={BrandColors.warmGold} />
      <Circle cx="32" cy="33" r="3" fill={bg} />
      <Line x1="32" y1="21" x2="32" y2="25" stroke={BrandColors.warmGold} strokeWidth="2.5" strokeLinecap="round" />
      <Line x1="32" y1="41" x2="32" y2="45" stroke={BrandColors.warmGold} strokeWidth="2.5" strokeLinecap="round" />
      <Line x1="20" y1="33" x2="24" y2="33" stroke={BrandColors.warmGold} strokeWidth="2.5" strokeLinecap="round" />
      <Line x1="40" y1="33" x2="44" y2="33" stroke={BrandColors.warmGold} strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}

interface RoamverlyWordmarkProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  inverted?: boolean;
}

export function RoamverlyWordmark({
  size = 'md',
  showTagline = false,
  inverted = false,
}: RoamverlyWordmarkProps) {
  const iconSize = size === 'lg' ? 52 : size === 'md' ? 36 : 28;
  const titleSize = size === 'lg' ? 28 : size === 'md' ? 20 : 16;
  const textColor = inverted ? BrandColors.white : BrandColors.deepNavy;
  const subColor = inverted ? '#CBD5E1' : '#546072';

  return (
    <View style={styles.row}>
      <RoamverlyMark size={iconSize} variant={inverted ? 'light' : 'navy'} />
      <View style={styles.textWrap}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { fontSize: titleSize, color: textColor }]}>
            Roam<Text style={{ color: BrandColors.warmGold }}>verly</Text>
          </Text>
        </View>
        {showTagline ? (
          <Text style={[styles.tagline, { color: subColor }]}>{BrandMeta.tagline}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
});

