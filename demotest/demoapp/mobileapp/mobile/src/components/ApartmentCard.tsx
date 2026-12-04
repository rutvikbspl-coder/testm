import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApartmentListing } from '../types/models';
import { BrandColors, Radii, SemanticColors, Shadows, Spacing, Typography } from '../theme/tokens';
import { formatInrFromPaise } from '../utils/format';
import { ListingImage } from './ListingImage';

export function ApartmentCard({
  apartment,
  isSaved,
  onToggleSave,
  onPress,
}: {
  apartment: ApartmentListing;
  isSaved: boolean;
  onToggleSave: () => void;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.card}>
      <View style={styles.imageWrap}>
        <ListingImage uri={apartment.galleryImages[0]} style={styles.image} label={apartment.title} />
        <TouchableOpacity
          onPress={onToggleSave}
          hitSlop={10}
          style={styles.heartBtn}
          accessibilityLabel={isSaved ? 'Remove from saved' : 'Save apartment'}
        >
          <Ionicons
            name={isSaved ? 'heart' : 'heart-outline'}
            size={20}
            color={isSaved ? '#E03E52' : BrandColors.deepNavy}
          />
        </TouchableOpacity>
        {apartment.offerBadge ? (
          <View style={styles.offerPill}>
            <Text style={styles.offerText}>{apartment.offerBadge}</Text>
          </View>
        ) : null}
        <View style={styles.modePill}>
          <Ionicons
            name={apartment.instantBook ? 'flash' : 'time-outline'}
            size={12}
            color={BrandColors.deepNavy}
          />
          <Text style={styles.modeText}>
            {apartment.instantBook ? 'Instant Book' : 'Request'}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.category}>{apartment.category} • {apartment.city}</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color={BrandColors.warmGold} />
            <Text style={styles.ratingText}>
              {apartment.rating.toFixed(2)} ({apartment.reviewCount})
            </Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={1}>
          {apartment.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {apartment.neighborhood} • {apartment.bedrooms} bed • Up to {apartment.maxGuests} guests
        </Text>

        <View style={styles.priceRow}>
          <View style={styles.priceWrap}>
            <Text style={styles.price}>{formatInrFromPaise(apartment.nightlyRatePaise)}</Text>
            <Text style={styles.perNight}> / night</Text>
          </View>
          <Text style={styles.hostTag}>Host: {apartment.hostName}</Text>
        </View>
      </View>
    </TouchableOpacity>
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
  imageWrap: {
    position: 'relative',
    height: 190,
    backgroundColor: BrandColors.deepNavy,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  heartBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: BrandColors.deepNavy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  offerText: {
    color: BrandColors.warmGold,
    fontSize: 11,
    fontWeight: '700',
  },
  modePill: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(248, 247, 242, 0.95)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  modeText: {
    color: BrandColors.deepNavy,
    fontSize: 11,
    fontWeight: '700',
  },
  body: {
    padding: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  category: {
    ...Typography.caption,
    color: BrandColors.warmGoldDark,
    fontWeight: '700',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
  },
  title: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
  },
  sub: {
    ...Typography.body,
    color: SemanticColors.textSecondary,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  price: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
  },
  perNight: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
  },
  hostTag: {
    ...Typography.caption,
    color: SemanticColors.textMuted,
  },
});

