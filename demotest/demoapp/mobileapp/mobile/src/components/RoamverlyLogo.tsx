import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BrandColors, BrandMeta } from '../theme/tokens';

const BNB_LOGO_SOURCE = require('../../assets/bnb-logo.png');

interface RoamverlyMarkProps {
  size?: number;
  variant?: 'navy' | 'light';
}

/**
 * Bistro & Bed (B&B) brand emblem rendered cleanly with rounded frame for light & dark surfaces.
 */
export function RoamverlyMark({ size = 40, variant = 'navy' }: RoamverlyMarkProps) {
  const radius = Math.max(8, Math.round(size * 0.24));
  return (
    <View
      style={[
        styles.markWrap,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderColor: variant === 'light' ? 'rgba(255,255,255,0.45)' : 'rgba(11,13,17,0.12)',
        },
      ]}
    >
      <Image
        source={BNB_LOGO_SOURCE}
        resizeMode="contain"
        style={{
          width: size - 2,
          height: size - 2,
          borderRadius: Math.max(6, radius - 1),
        }}
      />
    </View>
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
  const iconSize = size === 'lg' ? 58 : size === 'md' ? 44 : 34;
  const titleSize = size === 'lg' ? 25 : size === 'md' ? 19 : 15;
  const textColor = inverted ? BrandColors.white : BrandColors.deepNavy;
  const subColor = inverted ? '#E4E4E7' : '#52525B';

  return (
    <View style={styles.row}>
      <RoamverlyMark size={iconSize} variant={inverted ? 'light' : 'navy'} />
      <View style={styles.textWrap}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { fontSize: titleSize, color: textColor }]} numberOfLines={1}>
            BISTRO<Text style={{ color: BrandColors.warmGold }}>&amp;BED</Text>
          </Text>
        </View>
        {showTagline ? (
          <Text style={[styles.tagline, { color: subColor }]} numberOfLines={1}>
            {BrandMeta.tagline}
          </Text>
        ) : (
          <Text
            style={[
              styles.microSub,
              { color: inverted ? 'rgba(255,255,255,0.75)' : BrandColors.warmGoldDark },
            ]}
            numberOfLines={1}
          >
            B&amp;B STAYS
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  markWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  textWrap: {
    justifyContent: 'center',
    flexShrink: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  title: {
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  microSub: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 1,
  },
  tagline: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
});
