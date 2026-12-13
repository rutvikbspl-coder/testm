import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RoamverlyWordmark } from '../../../src/components/RoamverlyLogo';
import { ApartmentCard } from '../../../src/components/ApartmentCard';
import { PropertyMapView } from '../../../src/components/PropertyMapView';
import { AnimatedPropertyCard, PropertyFeedSkeleton } from '../../../src/components/Skeleton';
import { Badge, Card, DemoBanner, EmptyState, ScreenWrapper, SectionHeader } from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { PropertyCategory } from '../../../src/types/models';
import { formatShortDate, getBookingStatusMeta } from '../../../src/utils/format';
import {
  calculateDistanceKm,
  detectDeviceGeoPoint,
  formatDistanceKm,
  geocodeAddressQuery,
  GeoPoint,
  inferCoordinatesFromAddress,
  searchLiveLocationSuggestions,
  searchLocationSuggestions,
  startLiveLocationTracking,
} from '../../../src/utils/location';
import {
  getProGuestApartmentIds,
  isProOwnerRating,
  isTravelersChoiceApartment,
  PRO_GUEST_DISCOUNT_PCT,
} from '../../../src/utils/loyalty';

const CATEGORIES: ('All' | PropertyCategory)[] = [
  'All',
  'Serviced Loft',
  'Boutique Studio',
  'Family Suite',
  'Skyline Penthouse',
  'Heritage Home',
  'Workation Flat',
];

type QuickDiscoveryFilter =
  | 'all'
  | 'nearest'
  | 'travelers_choice'
  | 'pro_owner'
  | 'pro_guest'
  | 'instant';

export default function GuestExploreScreen() {
  const {
    appMode,
    liveApiConnected,
    isLoadingApartments,
    refreshLiveApartments,
    requireAccountForActivity,
    apartments,
    bookings,
    savedIds,
    toggleSaved,
    notifications,
    currentUser,
    switchRole,
    logout,
    notifyOwnerOfGuestInterest,
  } = useAppState();
  const didMountSearchRef = useRef(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | PropertyCategory>('All');
  const [quickFilter, setQuickFilter] = useState<QuickDiscoveryFilter>('all');
  const [showInlineMap, setShowInlineMap] = useState(true);
  const [selectedMapAptId, setSelectedMapAptId] = useState<string | null>(null);
  const [referencePoint, setReferencePoint] = useState<GeoPoint | null>(() => {
    const city = currentUser?.city || 'Bengaluru';
    const inferred = inferCoordinatesFromAddress(undefined, undefined, city);
    return { lat: inferred.lat, lng: inferred.lng, label: inferred.label };
  });
  const [detectingGps, setDetectingGps] = useState(false);
  const [liveTracking, setLiveTracking] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [isLoadingResults, setIsLoadingResults] = useState(true);

  const isAlsoOwner = Boolean(currentUser?.roles.includes('host'));
  const unreadNotifs = notifications.filter((n) => n.recipientRole === 'guest' && !n.read).length;

  useEffect(() => {
    const timer = setTimeout(() => setIsLoadingResults(false), 320);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setIsLoadingResults(true);
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setIsLoadingResults(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!didMountSearchRef.current) {
      didMountSearchRef.current = true;
      return;
    }
    if (appMode === 'live') {
      void refreshLiveApartments({
        q: debouncedQuery || undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
      });
    }
  }, [debouncedQuery, selectedCategory, appMode]);

  useEffect(() => {
    if (!searchInput.trim()) return;
    let active = true;
    void geocodeAddressQuery(searchInput).then((pt) => {
      if (active && pt) {
        setReferencePoint(pt);
      }
    });
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  const triggerFilterSkeleton = (fn: () => void) => {
    setIsLoadingResults(true);
    fn();
    setTimeout(() => setIsLoadingResults(false), 160);
  };

  useEffect(() => {
    if (!liveTracking) return;
    let stopTracking: (() => void) | undefined;
    let cancelled = false;

    void startLiveLocationTracking({
      onLocation: (pt) => {
        if (cancelled) return;
        setLocationDenied(false);
        setReferencePoint(pt);
        setQuickFilter('nearest');
      },
      onDenied: () => {
        if (cancelled) return;
        setLocationDenied(true);
        setLiveTracking(false);
      },
    }).then((stop) => {
      if (cancelled) stop();
      else stopTracking = stop;
    });

    return () => {
      cancelled = true;
      stopTracking?.();
    };
  }, [liveTracking]);

  const handleDetectNearMe = async () => {
    setDetectingGps(true);
    setIsLoadingResults(true);
    const gps = await detectDeviceGeoPoint();
    if (gps) {
      setLocationDenied(false);
      setReferencePoint(gps);
    } else {
      setLocationDenied(true);
      const city = currentUser?.city || 'Bengaluru';
      const inferred = inferCoordinatesFromAddress(undefined, undefined, city);
      setReferencePoint({ lat: inferred.lat, lng: inferred.lng, label: inferred.label });
    }
    setQuickFilter('nearest');
    setShowInlineMap(true);
    setDetectingGps(false);
    setIsLoadingResults(false);
  };

  const proGuestApartmentIds = useMemo(
    () => new Set(getProGuestApartmentIds(bookings, currentUser?.id, currentUser?.email)),
    [bookings, currentUser]
  );

  const nextTrip = useMemo(() => {
    const guestId = currentUser?.id;
    return bookings.find(
      (b) =>
        (b.guestId === guestId ||
          (guestId === 'usr_guest_01' && b.guestEmail === 'guest.demo@roamverly.example')) &&
        ['checked_in', 'awaiting_payment', 'confirmed', 'awaiting_host_approval'].includes(b.status)
    );
  }, [bookings, currentUser]);

  const filteredWithDistance = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    const list = apartments
      .filter((a) => {
        if (a.status !== 'published') return false;
        if (selectedCategory !== 'All' && a.category !== selectedCategory) return false;
        if (quickFilter === 'travelers_choice' && !isTravelersChoiceApartment(a)) return false;
        if (quickFilter === 'pro_owner' && !isProOwnerRating(a.hostRating)) return false;
        if (quickFilter === 'pro_guest' && !proGuestApartmentIds.has(a.id)) return false;
        if (quickFilter === 'instant' && !a.instantBook) return false;
        if (q) {
          const hay = `${a.title} ${a.city} ${a.neighborhood} ${a.address} ${a.category} ${a.hostName} ${a.amenities.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((apt) => {
        const distanceKm = referencePoint
          ? calculateDistanceKm(
              referencePoint.lat,
              referencePoint.lng,
              apt.mapCoords.lat,
              apt.mapCoords.lng
            )
          : undefined;
        return { apartment: apt, distanceKm };
      });

    if (quickFilter === 'nearest' || (debouncedQuery && referencePoint)) {
      return [...list].sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  }, [apartments, selectedCategory, quickFilter, debouncedQuery, proGuestApartmentIds, referencePoint]);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2 || filteredWithDistance.length === 0) return;
    const firstMatch = filteredWithDistance[0]?.apartment;
    if (firstMatch) {
      notifyOwnerOfGuestInterest({
        type: 'search',
        apartmentId: firstMatch.id,
        query: debouncedQuery,
      });
    }
  }, [debouncedQuery, filteredWithDistance.length]);

  const [livePlaces, setLivePlaces] = useState<GeoPoint[]>([]);

  useEffect(() => {
    const clean = searchInput.trim();
    if (clean.length < 2) {
      setLivePlaces([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      void searchLiveLocationSuggestions(clean, referencePoint, 5).then((pts) => {
        if (active) setLivePlaces(pts);
      });
    }, 260);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [searchInput, referencePoint?.lat, referencePoint?.lng]);

  const locationSuggestions = useMemo(() => {
    const base = searchLocationSuggestions(searchInput, 4);
    const merged = [...base];
    for (const pt of livePlaces) {
      if (!merged.some((m) => m.label.toLowerCase() === pt.label.toLowerCase())) {
        merged.push(pt);
      }
    }
    return merged.slice(0, 5);
  }, [searchInput, livePlaces]);

  const propertySuggestions = useMemo(() => {
    const clean = searchInput.trim().toLowerCase();
    if (!clean) return [];
    return apartments
      .filter(
        (a) =>
          a.status === 'published' &&
          (a.title.toLowerCase().includes(clean) ||
            a.city.toLowerCase().includes(clean) ||
            a.neighborhood.toLowerCase().includes(clean) ||
            a.address.toLowerCase().includes(clean))
      )
      .slice(0, 4)
      .map((apt) => ({
        apartment: apt,
        distanceKm: referencePoint
          ? calculateDistanceKm(referencePoint.lat, referencePoint.lng, apt.mapCoords.lat, apt.mapCoords.lng)
          : undefined,
      }));
  }, [apartments, searchInput, referencePoint]);

  const nearestHighlighted = filteredWithDistance[0];

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel={currentUser ? 'GUEST' : 'EXPLORE'}
        note={
          currentUser
            ? `Signed in as ${currentUser.name}`
            : 'Verified Stays • Sign in or register to book'
        }
        onSwitchRole={() => {
          if (currentUser) {
            logout();
            router.replace('/(auth)/welcome');
          } else {
            router.push({ pathname: '/(auth)/login', params: { tab: 'signup' } });
          }
        }}
      />

      <View style={styles.topBar}>
        <RoamverlyWordmark size="sm" />
        <View style={styles.topActions}>
          <TouchableOpacity
            onPress={() => {
              if (!requireAccountForActivity('manage or list properties', '/(guest)/become-host')) {
                return;
              }
              if (isAlsoOwner) {
                switchRole('host');
                router.replace('/(host)/dashboard');
              } else {
                router.push('/(guest)/become-host');
              }
            }}
            style={styles.ownerModePill}
          >
            <Ionicons
              name={currentUser ? 'key-outline' : 'person-add-outline'}
              size={14}
              color={BrandColors.deepNavy}
            />
            <Text style={styles.ownerModeText}>
              {!currentUser ? 'Sign In / Register' : isAlsoOwner ? 'Host Mode' : 'Become a Host'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              if (!requireAccountForActivity('view notifications', '/(guest)/notifications')) return;
              router.push('/(guest)/notifications');
            }}
            style={styles.bellBtn}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={22} color={BrandColors.deepNavy} />
            {unreadNotifs > 0 ? (
              <View style={styles.bellDot}>
                <Text style={styles.bellDotText}>{unreadNotifs}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.searchCard}>
          <View style={styles.searchInputRow}>
            <Ionicons name="search" size={19} color={BrandColors.deepNavy} />
            <TextInput
              value={searchInput}
              onFocus={() => setSearchFocused(true)}
              onChangeText={(txt) => {
                setSearchInput(txt);
                setSearchFocused(true);
              }}
              placeholder="Search city, address, area or stay..."
              placeholderTextColor={SemanticColors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searchInput ? (
              <TouchableOpacity
                onPress={() => {
                  setSearchInput('');
                  setSearchFocused(false);
                }}
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={18} color={SemanticColors.textMuted} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={handleDetectNearMe}
              style={styles.nearMePill}
              accessibilityLabel="Find nearest property on street map"
            >
              <Ionicons name="locate" size={14} color={BrandColors.deepNavy} />
              <Text style={styles.nearMeText}>Near Me</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(guest)/search')}
              style={styles.filterIconBox}
              accessibilityLabel="Open Full Filters & Search"
            >
              <Ionicons name="options-outline" size={18} color={BrandColors.deepNavy} />
            </TouchableOpacity>
          </View>

          {searchFocused &&
          searchInput.trim().length > 0 &&
          (locationSuggestions.length > 0 || propertySuggestions.length > 0) ? (
            <View style={styles.suggestDropdown}>
              {locationSuggestions.map((loc) => (
                <TouchableOpacity
                  key={`exp_loc_${loc.label}`}
                  onPress={() => {
                    setReferencePoint(loc);
                    setSearchInput(loc.label.split(',')[0]);
                    setQuickFilter('nearest');
                    setShowInlineMap(true);
                    setSearchFocused(false);
                  }}
                  style={styles.suggestRow}
                >
                  <View style={styles.suggestIconPin}>
                    <Ionicons name="location" size={14} color={SemanticColors.info} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.suggestTitle} numberOfLines={1}>
                      {loc.label}
                    </Text>
                    <Text style={styles.suggestSub}>Location • Show distance &amp; stays near here</Text>
                  </View>
                </TouchableOpacity>
              ))}
              {propertySuggestions.map(({ apartment: apt, distanceKm }) => (
                <TouchableOpacity
                  key={`exp_prop_${apt.id}`}
                  onPress={() => {
                    setSelectedMapAptId(apt.id);
                    setShowInlineMap(true);
                    setSearchFocused(false);
                    router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } });
                  }}
                  style={styles.suggestRow}
                >
                  <View style={styles.suggestIconHome}>
                    <Ionicons name="home-outline" size={14} color={BrandColors.deepNavy} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.suggestTitle} numberOfLines={1}>
                      {apt.title}
                    </Text>
                    <Text style={styles.suggestSub} numberOfLines={1}>
                      {apt.neighborhood}, {apt.city}
                      {typeof distanceKm === 'number' ? ` • ${formatDistanceKm(distanceKm)}` : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <View style={styles.searchFooterRow}>
            <TouchableOpacity
              onPress={() => setShowInlineMap((v) => !v)}
              style={styles.mapToggleInline}
            >
              <Ionicons
                name={showInlineMap ? 'map' : 'map-outline'}
                size={14}
                color={BrandColors.deepNavy}
              />
              <Text style={styles.mapToggleText}>
                {showInlineMap ? 'Hide Street Map' : 'Show Nearest on Map'}
              </Text>
            </TouchableOpacity>
            {nearestHighlighted && typeof nearestHighlighted.distanceKm === 'number' ? (
              <Text style={styles.nearestHint} numberOfLines={1}>
                Closest: {nearestHighlighted.apartment.city} (
                {formatDistanceKm(nearestHighlighted.distanceKm)})
              </Text>
            ) : null}
          </View>
        </View>

        {showInlineMap && filteredWithDistance.length > 0 ? (
          <PropertyMapView
            items={filteredWithDistance}
            selectedId={selectedMapAptId}
            onSelectApartment={(id) => setSelectedMapAptId(id)}
            onOpenListing={(id) =>
              router.push({ pathname: '/(guest)/listing/[id]', params: { id } })
            }
            referencePoint={referencePoint}
            onSelectReferencePoint={(pt) => {
              setLiveTracking(false);
              setReferencePoint(pt);
              setQuickFilter('nearest');
            }}
            onDetectGps={handleDetectNearMe}
            detectingGps={detectingGps}
            liveTracking={liveTracking}
            onToggleLiveTracking={() => {
              setShowInlineMap(true);
              setLocationDenied(false);
              setLiveTracking((v) => !v);
            }}
            locationDenied={locationDenied}
          />
        ) : null}

        {proGuestApartmentIds.size > 0 ? (
          <Card
            onPress={() => triggerFilterSkeleton(() => setQuickFilter('pro_guest'))}
            style={styles.proGuestBanner}
          >
            <View style={styles.tripRow}>
              <View style={styles.proBadgeCircle}>
                <Ionicons name="sparkles" size={18} color={BrandColors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.proBannerTitle}>
                  Pro Guest Unlocked • {PRO_GUEST_DISCOUNT_PCT}% Off
                </Text>
                <Text style={styles.proBannerSub}>
                  You have booked the same stay 3+ times! Automatic {PRO_GUEST_DISCOUNT_PCT}% loyalty
                  savings apply on your next reservation.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={BrandColors.warmGold} />
            </View>
          </Card>
        ) : null}

        {nextTrip ? (
          <Card
            onPress={() =>
              router.push({ pathname: '/(guest)/booking/[id]', params: { id: nextTrip.id } })
            }
            style={styles.tripCard}
          >
            <View style={styles.tripRow}>
              <View style={{ flex: 1 }}>
                <View style={styles.tripTop}>
                  <Badge
                    label={getBookingStatusMeta(nextTrip.status).label}
                    bg={getBookingStatusMeta(nextTrip.status).bg}
                    fg={getBookingStatusMeta(nextTrip.status).fg}
                  />
                  <Text style={styles.tripRef}>{nextTrip.reference}</Text>
                </View>
                <Text style={styles.tripTitle} numberOfLines={1}>
                  {nextTrip.apartmentTitle}
                </Text>
                <Text style={styles.tripMeta}>
                  {formatShortDate(nextTrip.checkInDate)} → {formatShortDate(nextTrip.checkOutDate)} •{' '}
                  {nextTrip.status === 'awaiting_payment'
                    ? 'Tap to complete payment'
                    : 'Tap for check-in guide & details'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={BrandColors.deepNavy} />
            </View>
          </Card>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickScroll}
        >
          {(
            [
              ['all', 'All Stays', 'sparkles-outline'],
              ['nearest', 'Nearest Stays', 'navigate-outline'],
              ['travelers_choice', 'Guest Favorites', 'ribbon-outline'],
              ['pro_owner', 'Superhosts', 'shield-checkmark-outline'],
              ['pro_guest', `Pro Guest (${PRO_GUEST_DISCOUNT_PCT}% Off)`, 'pricetag-outline'],
              ['instant', 'Instant Book', 'flash-outline'],
            ] as [QuickDiscoveryFilter, string, keyof typeof Ionicons.glyphMap][]
          ).map(([key, label, icon]) => {
            const active = quickFilter === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => triggerFilterSkeleton(() => setQuickFilter(key))}
                style={[styles.quickChip, active && styles.quickChipActive]}
              >
                <Ionicons
                  name={icon}
                  size={13}
                  color={active ? BrandColors.warmGold : BrandColors.deepNavy}
                />
                <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catScroll}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => triggerFilterSkeleton(() => setSelectedCategory(cat))}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <SectionHeader
          title={
            quickFilter === 'nearest'
              ? `Nearest Stays (${filteredWithDistance.length})`
              : quickFilter === 'travelers_choice'
              ? `Guest Favorites (${filteredWithDistance.length})`
              : selectedCategory === 'All'
              ? `Explore Stays (${filteredWithDistance.length})`
              : `${selectedCategory} (${filteredWithDistance.length})`
          }
          actionLabel="Map & Filters"
          onAction={() => router.push('/(guest)/search')}
        />

        {isLoadingResults || isLoadingApartments ? (
          <PropertyFeedSkeleton count={3} />
        ) : filteredWithDistance.length === 0 ? (
          <EmptyState
            icon="home-outline"
            title="No properties match this search"
            message="Try clearing your search query, switching categories, or resetting filters."
            actionTitle="Show All Stays"
            onAction={() => {
              setSearchInput('');
              setSelectedCategory('All');
              setQuickFilter('all');
            }}
          />
        ) : (
          filteredWithDistance.map(({ apartment: apt, distanceKm }, idx) => (
            <AnimatedPropertyCard key={`${apt.id}_${quickFilter}_${selectedCategory}`} index={idx}>
              <ApartmentCard
                apartment={apt}
                isSaved={savedIds.includes(apt.id)}
                isProGuest={proGuestApartmentIds.has(apt.id)}
                distanceKm={distanceKm}
                onToggleSave={() => {
                  if (!requireAccountForActivity('save properties to your wishlist', '/(guest)/explore')) {
                    return;
                  }
                  toggleSaved(apt.id);
                }}
                onPress={() =>
                  router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } })
                }
              />
            </AnimatedPropertyCard>
          ))
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: BrandColors.white,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ownerModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  ownerModeText: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.deepNavy,
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: SemanticColors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellDotText: { color: BrandColors.white, fontSize: 10, fontWeight: '800' },
  content: { padding: Spacing.lg },
  searchCard: {
    backgroundColor: BrandColors.white,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 11,
    gap: 8,
    marginBottom: Spacing.md,
    shadowColor: BrandColors.deepNavy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minWidth: 100,
    fontSize: 14,
    color: BrandColors.deepNavy,
    paddingVertical: 4,
  },
  nearMePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  nearMeText: { fontSize: 11, fontWeight: '800', color: BrandColors.deepNavy },
  filterIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SemanticColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  mapToggleInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  mapToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: BrandColors.deepNavy,
  },
  suggestDropdown: {
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
    marginTop: 4,
    paddingTop: 4,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  suggestIconPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SemanticColors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestIconHome: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SemanticColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestTitle: { ...Typography.bodySemi, fontSize: 13, color: BrandColors.deepNavy },
  suggestSub: { ...Typography.caption, fontSize: 11, color: SemanticColors.textSecondary },
  nearestHint: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
    flexShrink: 1,
  },
  proGuestBanner: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  proBadgeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BrandColors.warmGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBannerTitle: { ...Typography.h3, color: BrandColors.warmGold },
  proBannerSub: { ...Typography.caption, color: '#CBD5E1', marginTop: 2 },
  tripCard: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
    backgroundColor: BrandColors.ivory,
    borderColor: BrandColors.warmGold,
  },
  tripRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tripTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  tripRef: { ...Typography.caption, color: SemanticColors.textMuted, fontWeight: '700' },
  tripTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  tripMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  quickScroll: { gap: 8, paddingBottom: Spacing.sm },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: BrandColors.warmGoldSoft,
  },
  quickChipActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
  },
  quickChipText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  quickChipTextActive: { color: BrandColors.warmGold },
  catScroll: { gap: 8, paddingBottom: Spacing.md },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  catChipActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
  },
  catChipText: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  catChipTextActive: { color: BrandColors.white },
});
