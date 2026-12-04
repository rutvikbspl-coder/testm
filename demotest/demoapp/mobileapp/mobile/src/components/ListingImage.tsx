import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StyleProp, ImageStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { BrandColors } from '../theme/tokens';

export function ListingImage({
  uri,
  style,
  label,
}: {
  uri?: string;
  style?: StyleProp<ImageStyle>;
  label?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  if (!uri || failed) {
    return (
      <View style={[styles.fallback, style]}>
        <Ionicons name="business-outline" size={28} color={BrandColors.warmGold} />
        {label ? (
          <Text style={styles.fallbackText} numberOfLines={1}>
            {label}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={style}
      contentFit="cover"
      transition={200}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 6,
  },
  fallbackText: {
    color: BrandColors.ivory,
    fontSize: 12,
    fontWeight: '600',
  },
});

