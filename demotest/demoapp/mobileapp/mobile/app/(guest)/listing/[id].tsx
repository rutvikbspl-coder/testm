import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ListingImage } from '../../../src/components/ListingImage';
import { PropertyMapView } from '../../../src/components/PropertyMapView';
import { StayDateRangePicker } from '../../../src/components/StayDateRangePicker';
import { ReviewCategorySummary, ReviewFormCard, ReviewPhotosStrip } from '../../../src/components/ReviewWidgets';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  InputField,
  ScreenWrapper,
  StatusBanner,
  Stepper,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import {
  addDaysIso,
  calculateNights,
  calculateStayQuote,
  formatInrFromPaise,
  getEachStayDate,
  getUnitBaseNightlyRatePaise,
  isApartmentDateUnavailable,
  isValidIsoDateRange,
} from '../../../src/utils/format';
import {
  getPropertyBookingCountForGuest,
  isProOwnerRating,
  isTravelersChoiceApartment,
  PRO_GUEST_DISCOUNT_PCT,
  PRO_GUEST_REQUIRED_BOOKINGS,
} from '../../../src/utils/loyalty';

export default function GuestListingDetailScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const galleryRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const {
    id,
    checkInDate: pIn,
    checkOutDate: pOut,
    adults: pAdults,
    children: pChildren,
  } = useLocalSearchParams<{
    id: string;
    checkInDate?: string;
    checkOutDate?: string;
    adults?: string;
    children?: string;
  }>();

  const {
    apartments,
    bookings,
    reviews,
    currentUser,
    savedIds,
    toggleSaved,
    collections,
    addToCollection,
    removeFromCollection,
    startConversationWithHost,
    fetchApartmentDetailsLive,
    editGuestReview,
    logout,
    notifyOwnerOfGuestInterest,
    requireAccountForActivity,
  } = useAppState();

  const apt = apartments.find((a) => a.id === id);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [selectedUnitId, setSelectedUnitId] = useState<string | undefined>(undefined);
  const [checkInDate, setCheckInDate] = useState(pIn || '2026-12-10');
  const [checkOutDate, setCheckOutDate] = useState(pOut || '2026-12-12');
  const [adults, setAdults] = useState(Number(pAdults) || 2);
  const [children, setChildren] = useState(Number(pChildren) || 0);
  const [reviewStarFilter, setReviewStarFilter] = useState<'all' | 5 | 4 | 3>('all');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  useEffect(() => {
    setSavedNotice(null);
    setActivePhotoIdx(0);
    galleryRef.current?.scrollTo({ x: 0, animated: false });
    const firstActive = apt?.units.find((u) => u.status === 'active') || apt?.units[0];
    setSelectedUnitId(firstActive?.id);
    setCheckInDate(pIn || '2026-12-10');
    setCheckOutDate(pOut || '2026-12-12');
    setAdults(Number(pAdults) || 2);
    setChildren(Number(pChildren) || 0);
    if (id) {
      void fetchApartmentDetailsLive(id);
    }
    if (apt?.id) {
      notifyOwnerOfGuestInterest({ type: 'view', apartmentId: apt.id });
    }
  }, [id, pIn, pOut, pAdults, pChildren]);

  const datesValid = isValidIsoDateRange(checkInDate, checkOutDate);
  const stayDates = useMemo(
    () => (datesValid ? getEachStayDate(checkInDate, checkOutDate) : []),
    [checkInDate, checkOutDate, datesValid]
  );

  const chosenUnit = apt
    ? apt.units.find((u) => u.id === selectedUnitId) ||
      apt.units.find((u) => u.status === 'active') ||
      apt.units[0]
    : undefined;

  const propertyStayCount = useMemo(
    () =>
      apt
        ? getPropertyBookingCountForGuest(bookings, currentUser?.id, currentUser?.email, apt.id)
        : 0,
    [apt, bookings, currentUser]
  );
  const isProGuest = propertyStayCount >= PRO_GUEST_REQUIRED_BOOKINGS;
  const proGuestDiscountPct = isProGuest ? PRO_GUEST_DISCOUNT_PCT : 0;

  const availability = useMemo(() => {
    if (!apt) {
      return {
        ok: false,
        reason: 'Listing not found',
        nights: 1,
        nightlySubtotalPaise: 0,
        estimatedTotalPaise: 0,
        discountPaise: 0,
        proGuestDiscountPaise: 0,
        hasCustomOrWeekendRate: false,
      };
    }
    const q = calculateStayQuote(
      apt,
      checkInDate,
      checkOutDate,
      undefined,
      chosenUnit?.id,
      proGuestDiscountPct
    );
    const {
      nights,
      nightlySubtotalPaise,
      discountPaise,
      proGuestDiscountPaise,
      totalPaise: estimatedTotalPaise,
      hasCustomOrWeekendRate,
    } = q;

    if (!datesValid) {
      return {
        ok: false,
        reason: 'Enter valid YYYY-MM-DD dates with Check-out after Check-in.',
        nights,
        nightlySubtotalPaise,
        estimatedTotalPaise,
        discountPaise,
        proGuestDiscountPaise,
        hasCustomOrWeekendRate,
      };
    }
    if (nights < apt.minNights) {
      return {
        ok: false,
        reason: `Minimum stay for this apartment is ${apt.minNights} night(s).`,
        nights,
        nightlySubtotalPaise,
        estimatedTotalPaise,
        discountPaise,
        proGuestDiscountPaise,
        hasCustomOrWeekendRate,
      };
    }
    if (nights > apt.maxNights) {
      return {
        ok: false,
        reason: `Maximum stay for this apartment is ${apt.maxNights} nights.`,
        nights,
        nightlySubtotalPaise,
        estimatedTotalPaise,
        discountPaise,
        proGuestDiscountPaise,
        hasCustomOrWeekendRate,
      };
    }
    const blocked = stayDates.filter((d) => isApartmentDateUnavailable(apt, d, chosenUnit?.id));
    if (blocked.length > 0) {
      return {
        ok: false,
        reason: `${chosenUnit?.unitCode || 'Unit'} unavailable on: ${blocked.join(', ')}. Try another date or switch unit above.`,
        nights,
        nightlySubtotalPaise,
        estimatedTotalPaise,
        discountPaise,
        proGuestDiscountPaise,
        hasCustomOrWeekendRate,
      };
    }
    if (adults + children > apt.maxGuests) {
      return {
        ok: false,
        reason: `Supports up to ${apt.maxGuests} guests total.`,
        nights,
        nightlySubtotalPaise,
        estimatedTotalPaise,
        discountPaise,
        proGuestDiscountPaise,
        hasCustomOrWeekendRate,
      };
    }
    const activeUnits = apt.units.filter((u) => u.status === 'active');
    if (activeUnits.length === 0) {
      return {
        ok: false,
        reason: 'All physical units are currently under maintenance.',
        nights,
        nightlySubtotalPaise,
        estimatedTotalPaise,
        discountPaise,
        proGuestDiscountPaise,
        hasCustomOrWeekendRate,
      };
    }
    return {
      ok: true,
      reason: '',
      nights,
      nightlySubtotalPaise,
      estimatedTotalPaise,
      discountPaise,
      proGuestDiscountPaise,
      hasCustomOrWeekendRate,
    };
  }, [apt, chosenUnit?.id, checkInDate, checkOutDate, datesValid, stayDates, adults, children, proGuestDiscountPct]);

  if (!apt) {
    return (
      <ScreenWrapper>
        <AppHeader title="Apartment" onBack={() => router.back()} />
        <View style={{ padding: 20, gap: 12 }}>
          <Text style={styles.desc}>Apartment not found or no longer available.</Text>
          <Button title="Browse Apartments" onPress={() => router.replace('/(guest)/explore')} />
        </View>
      </ScreenWrapper>
    );
  }

  const isSaved = savedIds.includes(apt.id);
  const aptReviews = reviews.filter((r) => r.apartmentId === apt.id && !r.hiddenByAdmin);
  const filteredReviews = aptReviews.filter((r) => {
    if (reviewStarFilter === 'all') return true;
    if (reviewStarFilter === 3) return r.rating <= 3;
    return r.rating === reviewStarFilter;
  });
  const effectiveUnitNightlyPaise = getUnitBaseNightlyRatePaise(apt, chosenUnit?.id);

  const goToPhoto = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(apt.galleryImages.length - 1, nextIdx));
    setActivePhotoIdx(clamped);
    galleryRef.current?.scrollTo({ x: clamped * screenWidth, animated: true });
  };

  const handleContactHost = async () => {
    if (!requireAccountForActivity('message the property owner', `/(guest)/listing/${apt.id}`)) {
      return;
    }
    const convId = await startConversationWithHost(apt.id);
    router.push({ pathname: '/(guest)/chat/[id]', params: { id: convId } });
  };

  const handleReserve = () => {
    if (!requireAccountForActivity('book this property', `/(guest)/listing/${apt.id}`)) {
      return;
    }
    router.push({
      pathname: '/(guest)/book/[id]',
      params: {
        id: apt.id,
        unitId: chosenUnit?.id || '',
        checkInDate: checkInDate.trim(),
        checkOutDate: checkOutDate.trim(),
        adults: String(adults),
        children: String(children),
      },
    });
  };

  return (
    <ScreenWrapper
      padded={false}
      footer={
        <View style={styles.footerBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.footerPrice}>
              {formatInrFromPaise(availability.estimatedTotalPaise)}{' '}
              <Text style={styles.footerUnit}>
                total ({availability.nights} {availability.nights === 1 ? 'night' : 'nights'})
              </Text>
            </Text>
            <Text style={styles.footerSub} numberOfLines={1}>
              {formatInrFromPaise(effectiveUnitNightlyPaise)}/nt •{' '}
              {apt.instantBook ? 'Instant Booking' : 'Owner Approval Required'}
            </Text>
          </View>
          <Button
            title={apt.instantBook ? 'Reserve Now' : 'Request to Book'}
            variant="gold"
            disabled={!availability.ok}
            onPress={handleReserve}
          />
        </View>
      }
    >
      <DemoBanner
        roleLabel="ROOM & STAY DETAILS"
        note={`${apt.buildingName} • ${apt.unitCategoryLabel}`}
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title={apt.title}
        subtitle={`${apt.neighborhood}, ${apt.city}`}
        onBack={() => router.back()}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              if (!requireAccountForActivity('save this stay', `/(guest)/listing/${apt.id}`)) return;
              toggleSaved(apt.id);
            }}
            style={styles.heartBtn}
          >
            <Ionicons
              name={isSaved ? 'heart' : 'heart-outline'}
              size={22}
              color={isSaved ? '#E03E52' : BrandColors.deepNavy}
            />
          </TouchableOpacity>
        }
      />

      <View style={styles.galleryContainer}>
        <ScrollView
          ref={galleryRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ height: 240, flexGrow: 0 }}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, screenWidth));
            setActivePhotoIdx(idx);
          }}
        >
          {apt.galleryImages.map((img, idx) => (
            <ListingImage
              key={`${apt.id}_img_${idx}`}
              uri={img}
              style={{ width: screenWidth, height: 240 }}
              label={`${apt.title} (${idx + 1}/${apt.galleryImages.length})`}
            />
          ))}
        </ScrollView>

        {apt.galleryImages.length > 1 ? (
          <>
            {activePhotoIdx > 0 ? (
              <TouchableOpacity
                onPress={() => goToPhoto(activePhotoIdx - 1)}
                style={[styles.galleryArrow, { left: 12 }]}
              >
                <Ionicons name="chevron-back" size={18} color={BrandColors.white} />
              </TouchableOpacity>
            ) : null}
            {activePhotoIdx < apt.galleryImages.length - 1 ? (
              <TouchableOpacity
                onPress={() => goToPhoto(activePhotoIdx + 1)}
                style={[styles.galleryArrow, { right: 12 }]}
              >
                <Ionicons name="chevron-forward" size={18} color={BrandColors.white} />
              </TouchableOpacity>
            ) : null}
            <View style={styles.photoCounter}>
              <Text style={styles.photoCounterText}>
                {activePhotoIdx + 1} / {apt.galleryImages.length}
              </Text>
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.badgesRow}>
          <Badge label={apt.category} bg={BrandColors.warmGoldSoft} fg={BrandColors.warmGoldDark} />
          <Badge
            label={`${apt.rating.toFixed(2)} ★ (${apt.reviewCount})`}
            bg={SemanticColors.surfaceMuted}
            fg={BrandColors.deepNavy}
          />
          {isTravelersChoiceApartment(apt) ? (
            <Badge
              label="Traveler's Choice"
              icon="ribbon"
              bg={BrandColors.warmGold}
              fg={BrandColors.white}
            />
          ) : null}
          {isProOwnerRating(apt.hostRating) ? (
            <Badge
              label="Pro Owner"
              icon="shield-checkmark-outline"
              bg={BrandColors.deepNavy}
              fg={BrandColors.warmGold}
            />
          ) : null}
          {apt.offerBadge ? (
            <Badge label={apt.offerBadge} bg={SemanticColors.successSoft} fg={SemanticColors.success} />
          ) : null}
        </View>

        <Card style={isProGuest ? styles.proGuestCardActive : styles.proGuestCardProgress}>
          <View style={styles.proGuestRow}>
            <Ionicons
              name={isProGuest ? 'sparkles' : 'ribbon-outline'}
              size={18}
              color={isProGuest ? BrandColors.warmGold : BrandColors.warmGoldDark}
            />
            <View style={{ flex: 1 }}>
              <Text style={isProGuest ? styles.proGuestTitleDarkBg : styles.proGuestTitle}>
                {isProGuest
                  ? `Pro Guest Unlocked • ${PRO_GUEST_DISCOUNT_PCT}% Off Applied`
                  : `Pro Guest Progress (${propertyStayCount}/${PRO_GUEST_REQUIRED_BOOKINGS} stays here)`}
              </Text>
              <Text style={isProGuest ? styles.proGuestSubDarkBg : styles.proGuestSub}>
                {isProGuest
                  ? `You've booked this property ${propertyStayCount} times! Automatic ${PRO_GUEST_DISCOUNT_PCT}% loyalty discount is active.`
                  : `Book this property ${PRO_GUEST_REQUIRED_BOOKINGS} times (${Math.max(
                      1,
                      PRO_GUEST_REQUIRED_BOOKINGS - propertyStayCount
                    )} more) to unlock Pro Guest ${PRO_GUEST_DISCOUNT_PCT}% off every future stay.`}
              </Text>
            </View>
          </View>
        </Card>

        <Text style={styles.title}>{apt.title}</Text>
        <Text style={styles.subtitle}>{apt.subtitle}</Text>
        <Text style={styles.buildingLine}>
          {apt.buildingName} • {apt.unitCategoryLabel}
        </Text>

        {/* Save to collection quick strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.colStrip}
        >
          {collections.map((c) => {
            const inCol = c.apartmentIds.includes(apt.id);
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  if (!requireAccountForActivity('save to collections', `/(guest)/listing/${apt.id}`)) {
                    return;
                  }
                  if (inCol) {
                    removeFromCollection(c.id, apt.id);
                    setSavedNotice(`Removed from "${c.name}"`);
                  } else {
                    addToCollection(c.id, apt.id);
                    setSavedNotice(`Added to "${c.name}"`);
                  }
                }}
                style={[styles.colPill, inCol && styles.colPillActive]}
              >
                <Ionicons
                  name={inCol ? 'bookmark' : 'bookmark-outline'}
                  size={13}
                  color={inCol ? BrandColors.warmGold : BrandColors.deepNavy}
                />
                <Text style={[styles.colPillText, inCol && { color: BrandColors.white }]}>
                  {inCol ? `Saved in ${c.name}` : `Save to ${c.name}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        {savedNotice ? (
          <View style={{ marginBottom: Spacing.sm }}>
            <StatusBanner tone="success" message={savedNotice} onDismiss={() => setSavedNotice(null)} />
          </View>
        ) : null}

        <Card style={styles.specCard}>
          <View style={styles.specGrid}>
            <View style={styles.specItem}>
              <Ionicons name="people-outline" size={18} color={BrandColors.deepNavy} />
              <Text style={styles.specText}>Up to {apt.maxGuests} Guests</Text>
            </View>
            <View style={styles.specItem}>
              <Ionicons name="bed-outline" size={18} color={BrandColors.deepNavy} />
              <Text style={styles.specText}>{apt.bedrooms} Bedroom(s)</Text>
            </View>
            <View style={styles.specItem}>
              <Ionicons name="water-outline" size={18} color={BrandColors.deepNavy} />
              <Text style={styles.specText}>{apt.bathrooms} Bath(s)</Text>
            </View>
            <View style={styles.specItem}>
              <Ionicons name="grid-outline" size={18} color={BrandColors.deepNavy} />
              <Text style={styles.specText}>{apt.rooms} Total Rooms</Text>
            </View>
          </View>
          <Divider />
          <View style={styles.timingRow}>
            <Text style={styles.timingText}>Check-in: {apt.checkInTime}</Text>
            <Text style={styles.timingText}>Check-out: {apt.checkOutTime}</Text>
            <Text style={styles.timingText}>
              Stay: {apt.minNights}–{apt.maxNights} nights
            </Text>
          </View>
        </Card>

        <Text style={styles.sectionTitle}>Rooms & Physical Units ({apt.units.length})</Text>
        <Card style={styles.unitsCard}>
          <Text style={styles.unitsHint}>
            Select an available unit/room to pre-assign for your stay:
          </Text>
          {apt.units.map((u) => {
            const isSelected = chosenUnit?.id === u.id;
            const isActive = u.status === 'active';
            const unitRate = getUnitBaseNightlyRatePaise(apt, u.id);
            const busyOnDates =
              isActive &&
              stayDates.some((d) => isApartmentDateUnavailable(apt, d, u.id));
            return (
              <TouchableOpacity
                key={u.id}
                disabled={!isActive}
                onPress={() => setSelectedUnitId(u.id)}
                style={[
                  styles.unitRow,
                  isSelected && styles.unitRowActive,
                  !isActive && styles.unitRowDisabled,
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.unitCode}>
                    {u.unitCode}
                    {u.unitLabel ? ` • ${u.unitLabel}` : ''}
                  </Text>
                  <Text style={styles.unitMeta}>
                    {u.floor} • {formatInrFromPaise(unitRate)}/nt •{' '}
                    {u.checkInGuide?.accessMethod || apt.checkInGuide.accessMethod || 'Keyless'}
                  </Text>
                </View>
                <Badge
                  label={
                    !isActive
                      ? 'Maintenance'
                      : busyOnDates
                      ? 'Busy (Pick Dates)'
                      : isSelected
                      ? 'Selected ✓'
                      : 'Available'
                  }
                  bg={
                    !isActive
                      ? SemanticColors.warningSoft
                      : busyOnDates
                      ? SemanticColors.dangerSoft
                      : isSelected
                      ? BrandColors.deepNavy
                      : SemanticColors.successSoft
                  }
                  fg={
                    !isActive
                      ? SemanticColors.warning
                      : busyOnDates
                      ? SemanticColors.danger
                      : isSelected
                      ? BrandColors.warmGold
                      : SemanticColors.success
                  }
                />
              </TouchableOpacity>
            );
          })}
        </Card>

        <Text style={styles.sectionTitle}>Check Availability & Rates</Text>
        <Card style={styles.checkCard}>
          <StayDateRangePicker
            label="Tap to Pick Check-in & Check-out Dates"
            checkInDate={checkInDate}
            checkOutDate={checkOutDate}
            apartment={apt}
            unitId={chosenUnit?.id}
            onChangeRange={(nextIn, nextOut) => {
              setCheckInDate(nextIn);
              setCheckOutDate(nextOut);
            }}
          />
          <View style={styles.presetRow}>
            {[2, 3, 7].map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => setCheckOutDate(addDaysIso(checkInDate, n))}
                style={[styles.presetChip, availability.nights === n && styles.presetChipActive]}
              >
                <Text
                  style={[
                    styles.presetText,
                    availability.nights === n && styles.presetTextActive,
                  ]}
                >
                  {n} Nights{n >= 7 ? ` (-${apt.longStayDiscountPct}%)` : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Stepper label="Adults" value={adults} min={1} max={apt.maxGuests} onChange={setAdults} />
          <Stepper label="Children" value={children} min={0} max={4} onChange={setChildren} />

          <View style={{ marginVertical: 8 }}>
            <StatusBanner
              tone={availability.ok ? 'success' : 'danger'}
              message={
                availability.ok
                  ? `Available for ${availability.nights} night(s) • ${chosenUnit?.unitCode || 'Unit ready'}`
                  : availability.reason
              }
            />
          </View>

          <Divider />
          <View style={styles.feeLine}>
            <Text style={styles.feeLabel}>
              {availability.hasCustomOrWeekendRate
                ? `Stay Nights (${availability.nights} nights • custom/weekend applied)`
                : `Unit Nightly Rate (${availability.nights} × ${formatInrFromPaise(effectiveUnitNightlyPaise)})`}
            </Text>
            <Text style={styles.feeVal}>
              {formatInrFromPaise(availability.nightlySubtotalPaise)}
            </Text>
          </View>
          <View style={styles.feeLine}>
            <Text style={styles.feeLabel}>Weekend Nightly Rate (Fri–Sun)</Text>
            <Text style={styles.feeVal}>{formatInrFromPaise(apt.weekendRatePaise)} / night</Text>
          </View>
          <View style={styles.feeLine}>
            <Text style={styles.feeLabel}>One-time Cleaning Fee</Text>
            <Text style={styles.feeVal}>{formatInrFromPaise(apt.cleaningFeePaise)}</Text>
          </View>
          <View style={styles.feeLine}>
            <Text style={styles.feeLabel}>Security Deposit (Refundable)</Text>
            <Text style={styles.feeVal}>
              {apt.securityDepositPaise > 0 ? formatInrFromPaise(apt.securityDepositPaise) : '₹0 (Waived)'}
            </Text>
          </View>
          {availability.discountPaise > 0 ? (
            <View style={styles.feeLine}>
              <Text style={[styles.feeLabel, { color: SemanticColors.success }]}>
                {availability.proGuestDiscountPaise > 0 &&
                availability.discountPaise > availability.proGuestDiscountPaise
                  ? `Long-Stay (${apt.longStayDiscountPct}%) + Pro Guest (${PRO_GUEST_DISCOUNT_PCT}%)`
                  : availability.proGuestDiscountPaise > 0
                  ? `Pro Guest Repeat-Stay Discount (${PRO_GUEST_DISCOUNT_PCT}%)`
                  : `Long-Stay Discount (${apt.longStayDiscountPct}%)`}
              </Text>
              <Text style={[styles.feeVal, { color: SemanticColors.success }]}>
                -{formatInrFromPaise(availability.discountPaise)}
              </Text>
            </View>
          ) : (
            <Text style={styles.promoHint}>
              Tip: Use promo code ROAM500 at checkout for ₹500 off, stay 7+ nights for {apt.longStayDiscountPct}% off, or book 3+ times for Pro Guest {PRO_GUEST_DISCOUNT_PCT}% off.
            </Text>
          )}
          <Divider />
          <View style={styles.feeLine}>
            <Text style={styles.totalLabel}>Estimated Stay Total</Text>
            <Text style={styles.totalVal}>{formatInrFromPaise(availability.estimatedTotalPaise)}</Text>
          </View>
        </Card>

        <Text style={styles.sectionTitle}>About this apartment</Text>
        <Text style={styles.desc}>{apt.description}</Text>

        <Text style={styles.sectionTitle}>Amenities ({apt.amenities.length})</Text>
        <View style={styles.amenityGrid}>
          {apt.amenities.map((am) => (
            <View key={am} style={styles.amenityChip}>
              <Ionicons name="checkmark-circle" size={15} color={SemanticColors.success} />
              <Text style={styles.amenityText}>{am}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Location &amp; Interactive Street Map</Text>
        <PropertyMapView
          items={[{ apartment: apt }]}
          selectedId={apt.id}
          onSelectApartment={() => {}}
          compact
        />

        <Text style={styles.sectionTitle}>Your Owner</Text>
        <Card
          onPress={() =>
            router.push({ pathname: '/(guest)/host/[id]', params: { id: apt.hostId } })
          }
          style={styles.hostCard}
        >
          <View style={styles.hostRow}>
            <View style={styles.hostAvatar}>
              <Text style={styles.hostAvatarText}>{apt.hostInitials}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 160 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={styles.hostName}>{apt.hostName}</Text>
                {isProOwnerRating(apt.hostRating) ? (
                  <Badge
                    label="Pro Owner"
                    bg={BrandColors.warmGoldSoft}
                    fg={BrandColors.warmGoldDark}
                  />
                ) : null}
              </View>
              <Text style={styles.hostMeta}>
                ★ {apt.hostRating.toFixed(1)} Owner Rating • Verified Payout Profile
              </Text>
              <Text style={[styles.hostMeta, { color: BrandColors.warmGoldDark, fontWeight: '700', marginTop: 2 }]}>
                Explore Owner Profile & Listings →
              </Text>
            </View>
            <Button title="Contact Owner" size="sm" variant="outline" onPress={handleContactHost} />
          </View>
        </Card>

        <Text style={styles.sectionTitle}>House Rules & Cancellation</Text>
        <Card style={styles.rulesCard}>
          {apt.houseRules.map((rule) => (
            <View key={rule} style={styles.ruleRow}>
              <Ionicons name="shield-outline" size={15} color={BrandColors.deepNavy} />
              <Text style={styles.ruleText}>{rule}</Text>
            </View>
          ))}
          <Divider />
          <Text style={styles.cancelNote}>
            Cancellation Policy ({apt.cancellationPolicy}):{' '}
            {apt.cancellationPolicy === 'Flexible'
              ? 'Full refund up to 24 hours before check-in.'
              : apt.cancellationPolicy === 'Moderate'
              ? '50% refund up to 48 hours before check-in.'
              : 'Non-refundable within 7 days of arrival.'}
          </Text>
        </Card>

        <Text style={styles.sectionTitle}>Guest Reviews ({aptReviews.length})</Text>
        <ReviewCategorySummary reviews={aptReviews} title={`${apt.rating.toFixed(2)}★ Airbnb-Style Breakdown`} />
        {aptReviews.length > 0 ? (
          <View style={styles.reviewFilterRow}>
            {(
              [
                ['all', `All (${aptReviews.length})`],
                [5, '5★'],
                [4, '4★'],
                [3, '≤3★'],
              ] as ['all' | 5 | 4 | 3, string][]
            ).map(([key, label]) => {
              const active = reviewStarFilter === key;
              return (
                <TouchableOpacity
                  key={String(key)}
                  onPress={() => setReviewStarFilter(key)}
                  style={[styles.reviewFilterPill, active && styles.reviewFilterPillActive]}
                >
                  <Text
                    style={[styles.reviewFilterText, active && styles.reviewFilterTextActive]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
        {filteredReviews.length === 0 ? (
          <Text style={styles.desc}>No reviews match this filter yet.</Text>
        ) : (
          filteredReviews.map((rev) => {
            const isMine = Boolean(currentUser && rev.guestId === currentUser.id);
            if (editingReviewId === rev.id) {
              return (
                <View key={rev.id} style={{ marginBottom: Spacing.md }}>
                  <ReviewFormCard
                    heading="Edit Your Review"
                    initialRating={rev.rating}
                    initialCategories={rev.categories}
                    initialComment={rev.comment}
                    initialPhotos={rev.photos}
                    submitLabel="Save Edits"
                    onCancel={() => setEditingReviewId(null)}
                    onSubmit={(r, c, cats, photos) => {
                      editGuestReview(rev.id, r, c, cats, photos);
                      setEditingReviewId(null);
                    }}
                  />
                </View>
              );
            }
            return (
              <Card key={rev.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewAuthor}>
                      {rev.guestName}
                      {isMine ? ' (You)' : ''}
                    </Text>
                    <Text style={styles.reviewMeta}>
                      {rev.unitCode ? `${rev.unitCode} • ` : ''}
                      {rev.createdAt}
                      {rev.updatedAt ? ` • Edited ${rev.updatedAt}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.reviewRating}>{'★'.repeat(rev.rating)}</Text>
                </View>
                <Text style={styles.reviewBody}>{rev.comment}</Text>
                <ReviewPhotosStrip photos={rev.photos} />
                {rev.categories ? (
                  <Text style={styles.reviewMeta}>
                    Cleanliness {rev.categories.cleanliness}★ • Key/Check-in {rev.categories.checkIn}★
                    • Comm {rev.categories.communication}★ • Wi-Fi {rev.categories.wifiAndAccuracy}★
                  </Text>
                ) : null}
                {rev.hostReply ? (
                  <View style={styles.hostReplyBox}>
                    <Text style={styles.hostReplyLabel}>Host reply:</Text>
                    <Text style={styles.hostReplyText}>{rev.hostReply}</Text>
                  </View>
                ) : null}
                {isMine ? (
                  <TouchableOpacity
                    onPress={() => setEditingReviewId(rev.id)}
                    style={styles.inlineEditBtn}
                  >
                    <Ionicons name="create-outline" size={14} color={BrandColors.deepNavy} />
                    <Text style={styles.inlineEditText}>Edit My Review</Text>
                  </TouchableOpacity>
                ) : null}
              </Card>
            );
          })
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  heartBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryContainer: {
    position: 'relative',
    height: 240,
    backgroundColor: BrandColors.deepNavy,
  },
  galleryArrow: {
    position: 'absolute',
    top: 102,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(20, 33, 61, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCounter: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(20, 33, 61, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  photoCounterText: {
    color: BrandColors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  body: { padding: Spacing.lg },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.sm },
  title: { ...Typography.hero, color: BrandColors.deepNavy },
  subtitle: { ...Typography.body, color: SemanticColors.textSecondary, marginTop: 4 },
  buildingLine: {
    ...Typography.caption,
    color: BrandColors.warmGoldDark,
    fontWeight: '700',
    marginTop: 4,
  },
  colStrip: { gap: 8, paddingVertical: Spacing.md },
  colPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  colPillActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
  },
  colPillText: { fontSize: 12, fontWeight: '600', color: BrandColors.deepNavy },
  specCard: { marginVertical: Spacing.sm },
  specGrid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  specItem: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: '45%' },
  specText: { ...Typography.bodyMedium, color: BrandColors.deepNavy },
  timingRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  timingText: { ...Typography.caption, color: SemanticColors.textSecondary },
  unitsCard: { gap: 10 },
  unitsHint: { ...Typography.caption, color: SemanticColors.textSecondary },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  unitRowActive: {
    borderColor: BrandColors.deepNavy,
    backgroundColor: '#F5F7FB',
  },
  unitRowDisabled: { opacity: 0.6, backgroundColor: SemanticColors.background },
  unitCode: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  unitMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  checkCard: { gap: 6 },
  dateRow: { flexDirection: 'row', gap: 10 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  presetChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  presetText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  presetTextActive: { color: BrandColors.white },
  feeLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 3 },
  feeLabel: { ...Typography.caption, color: SemanticColors.textSecondary, flex: 1 },
  feeVal: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  promoHint: { ...Typography.caption, color: BrandColors.warmGoldDark, marginTop: 4 },
  totalLabel: { ...Typography.h3, color: BrandColors.deepNavy },
  totalVal: { ...Typography.h2, color: BrandColors.deepNavy },
  sectionTitle: {
    ...Typography.h2,
    color: BrandColors.deepNavy,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  desc: { ...Typography.body, color: SemanticColors.textSecondary, lineHeight: 21 },
  amenityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  amenityText: { ...Typography.caption, color: BrandColors.charcoal },
  hostCard: { padding: Spacing.md },
  hostRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  proGuestCardActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
    marginTop: 10,
    padding: Spacing.md,
  },
  proGuestCardProgress: {
    backgroundColor: BrandColors.ivory,
    borderColor: BrandColors.warmGold,
    marginTop: 10,
    padding: Spacing.md,
  },
  proGuestRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  proGuestTitleDarkBg: { ...Typography.bodySemi, color: BrandColors.warmGold },
  proGuestSubDarkBg: { ...Typography.caption, color: '#CBD5E1', marginTop: 2 },
  proGuestTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  proGuestSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  hostAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatarText: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 16 },
  hostName: { ...Typography.h3, color: BrandColors.deepNavy },
  hostMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  rulesCard: { gap: 8 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ruleText: { ...Typography.body, color: BrandColors.charcoal, flex: 1 },
  cancelNote: { ...Typography.caption, color: SemanticColors.textSecondary },
  reviewCard: { marginBottom: Spacing.md, gap: 4 },
  reviewFilterRow: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 10, flexWrap: 'wrap' },
  reviewFilterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  reviewFilterPillActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  reviewFilterText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  reviewFilterTextActive: { color: BrandColors.white },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  reviewAuthor: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  reviewMeta: { ...Typography.caption, color: SemanticColors.textMuted, marginTop: 2 },
  reviewRating: { color: BrandColors.warmGold, fontWeight: '700' },
  reviewBody: { ...Typography.body, color: BrandColors.charcoal },
  inlineEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
  },
  inlineEditText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  hostReplyBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: SemanticColors.background,
  },
  hostReplyLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  hostReplyText: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  footerPrice: { ...Typography.h2, color: BrandColors.deepNavy },
  footerUnit: { ...Typography.caption, color: SemanticColors.textSecondary },
  footerSub: { ...Typography.caption, color: SemanticColors.textSecondary },
});
