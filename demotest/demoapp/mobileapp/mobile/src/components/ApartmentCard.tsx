import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApartmentListing } from '../types/models';
import { BrandColors, Radii, SemanticColors, Shadows, Spacing, Typography } from '../theme/tokens';
import { formatInrFromPaise } from '../utils/format';
import { formatDistanceKm } from '../utils/location';
import { isProOwnerRating, isTravelersChoiceApartment, PRO_GUEST_DISCOUNT_PCT } from '../utils/loyalty';
import { ListingImage } from './ListingImage';

export function ApartmentCard({
  apartment,
  isSaved,
  onToggleSave,
  onPress,
  isProGuest = false,
  distanceKm,
}: {
  apartment: ApartmentListing;
  isSaved: boolean;
  onToggleSave: () => void;
  onPress: () => void;
  isProGuest?: boolean;
  distanceKm?: number;
}) {
  const travelersChoice = isTravelersChoiceApartment(apartment);
  const proOwner = isProOwnerRating(apartment.hostRating);
  const effectivePricePaise = isProGuest
    ? Math.round(apartment.nightlyRatePaise * (1 - PRO_GUEST_DISCOUNT_PCT / 100))
    : apartment.nightlyRatePaise;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.card}>
      <View style={styles.imageWrap}>
        <ListingImage uri={apartment.galleryImages[0]} style={styles.image} label={apartment.title} />
        <TouchableOpacity
          onPress={onToggleSave}
          hitSlop={10}
          style={styles.heartBtn}
          accessibilityLabel={isSaved ? 'Remove from wishlists' : 'Save to wishlists'}
        >
          <Ionicons
            name={isSaved ? 'heart' : 'heart-outline'}
            size={21}
            color={isSaved ? BrandColors.warmGold : BrandColors.white}
          />
        </TouchableOpacity>
        {travelersChoice ? (
          <View style={styles.choicePill}>
            <Ionicons name="ribbon" size={12} color={BrandColors.deepNavy} />
            <Text style={styles.choiceText}>Guest favorite</Text>
          </View>
        ) : apartment.offerBadge ? (
          <View style={styles.offerPill}>
            <Text style={styles.offerText}>{apartment.offerBadge}</Text>
          </View>
        ) : null}

        {isProGuest ? (
          <View style={styles.proGuestPill}>
            <Ionicons name="sparkles" size={11} color={BrandColors.white} />
            <Text style={styles.proGuestText}>PRO GUEST • {PRO_GUEST_DISCOUNT_PCT}% OFF</Text>
          </View>
        ) : typeof distanceKm === 'number' ? (
          <View style={styles.distancePill}>
            <Ionicons name="navigate" size={11} color={BrandColors.warmGold} />
            <Text style={styles.distanceText}>{formatDistanceKm(distanceKm)}</Text>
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
          <Text style={styles.category} numberOfLines={1}>
            {apartment.category} • {apartment.city}
          </Text>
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
        {apartment.address ? (
          <Text style={styles.addressLine} numberOfLines={1}>
            <Ionicons name="location-outline" size={11} color={SemanticColors.textMuted} />{' '}
            {apartment.address}
          </Text>
        ) : null}

        <View style={styles.priceRow}>
          <View style={styles.priceWrap}>
            {isProGuest ? (
              <Text style={styles.strikePrice}>
                {formatInrFromPaise(apartment.nightlyRatePaise)}{' '}
              </Text>
            ) : null}
            <Text style={styles.price}>{formatInrFromPaise(effectivePricePaise)}</Text>
            <Text style={styles.perNight}> / night</Text>
          </View>
          <View style={styles.ownerRow}>
            {proOwner ? (
              <View style={styles.proOwnerChip}>
                <Text style={styles.proOwnerText}>Superhost</Text>
              </View>
            ) : null}
            <Text style={styles.hostTag} numberOfLines={1}>
              Hosted by {apartment.hostName}
            </Text>
          </View>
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
    height: 226,
    backgroundColor: SemanticColors.surfaceMuted,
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
    backgroundColor: 'rgba(34,34,34,0.38)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePill: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.white,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    ...Shadows.card,
  },
  choiceText: {
    color: BrandColors.deepNavy,
    fontSize: 11,
    fontWeight: '800',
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
  proGuestPill: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SemanticColors.success,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  proGuestText: {
    color: BrandColors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  distancePill: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(20, 33, 61, 0.9)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  distanceText: {
    color: BrandColors.white,
    fontSize: 10,
    fontWeight: '800',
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
    gap: 8,
  },
  category: {
    ...Typography.caption,
    color: BrandColors.warmGoldDark,
    fontWeight: '700',
    flexShrink: 1,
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
  addressLine: {
    ...Typography.caption,
    color: SemanticColors.textMuted,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    rowGap: 6,
    columnGap: 10,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  strikePrice: {
    ...Typography.caption,
    color: SemanticColors.textMuted,
    textDecorationLine: 'line-through',
    marginRight: 2,
  },
  price: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
  },
  perNight: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  proOwnerChip: {
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  proOwnerText: {
    fontSize: 10,
    fontWeight: '800',
    color: BrandColors.warmGoldDark,
  },
  hostTag: {
    ...Typography.caption,
    color: SemanticColors.textMuted,
    flexShrink: 1,
  },
});

