import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  StyleSheet,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ApartmentCard } from '../../src/components/ApartmentCard';
import { PropertyMapView } from '../../src/components/PropertyMapView';
import { AnimatedPropertyCard, PropertyFeedSkeleton } from '../../src/components/Skeleton';
import { StayDateRangePicker } from '../../src/components/StayDateRangePicker';
import {
  AppHeader,
  Card,
  DemoBanner,
  EmptyState,
  InputField,
  ScreenWrapper,
  Stepper,
} from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { getEachStayDate, isValidIsoDateRange } from '../../src/utils/format';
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
} from '../../src/utils/location';
import {
  getProGuestApartmentIds,
  isProOwnerRating,
  isTravelersChoiceApartment,
} from '../../src/utils/loyalty';

const AMENITY_FILTERS = ['Wi-Fi', 'Full Kitchen', 'Air Conditioning', 'Workspace', 'Parking'];
type SortOption = 'nearest' | 'recommended' | 'price_asc' | 'price_desc' | 'rating';

export default function GuestSearchScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const {
    appMode,
    isLoadingApartments,
    refreshLiveApartments,
    requireAccountForActivity,
    apartments,
    bookings,
    currentUser,
    savedIds,
    toggleSaved,
    notifyOwnerOfGuestInterest,
  } = useAppState();
  const [cityQuery, setCityQuery] = useState('');
  const [queryFocused, setQueryFocused] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('All');
  const [checkInDate, setCheckInDate] = useState('2026-12-10');
  const [checkOutDate, setCheckOutDate] = useState('2026-12-13');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [rooms, setRooms] = useState(1);
  const [maxPriceInr, setMaxPriceInr] = useState(100000);
  const [instantOnly, setInstantOnly] = useState(false);
  const [proOwnerOnly, setProOwnerOnly] = useState(false);
  const [travelersChoiceOnly, setTravelersChoiceOnly] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>(mode === 'map' ? 'nearest' : 'recommended');
  const [viewMode, setViewMode] = useState<'list' | 'map'>(mode === 'map' ? 'map' : 'list');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedMapAptId, setSelectedMapAptId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [liveTracking, setLiveTracking] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [referencePoint, setReferencePoint] = useState<GeoPoint>(() => {
    const inferred = inferCoordinatesFromAddress(undefined, undefined, currentUser?.city || 'Bengaluru');
    return { lat: inferred.lat, lng: inferred.lng, label: inferred.label };
  });

  useEffect(() => {
    if (mode === 'map' || mode === 'list') {
      setViewMode(mode);
      if (mode === 'map') setSortBy('nearest');
    }
  }, [mode]);

  useEffect(() => {
    setIsSearching(true);
    const timer = setTimeout(() => {
      const clean = cityQuery.trim();
      setDebouncedQuery(clean);
      if (appMode === 'live') {
        void refreshLiveApartments({
          q: clean || undefined,
          city: selectedCity !== 'All' ? selectedCity : undefined,
          guests: adults + children,
          rooms,
          maxPricePaise: maxPriceInr < 100000 ? maxPriceInr * 100 : undefined,
          instantBook: instantOnly || undefined,
          checkInDate: isValidIsoDateRange(checkInDate, checkOutDate) ? checkInDate : undefined,
          checkOutDate: isValidIsoDateRange(checkInDate, checkOutDate) ? checkOutDate : undefined,
        });
      }
      setIsSearching(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [cityQuery, selectedCity, adults, children, rooms, maxPriceInr, instantOnly, checkInDate, checkOutDate, appMode]);

  useEffect(() => {
    if (!debouncedQuery) return;
    let active = true;
    void geocodeAddressQuery(debouncedQuery).then((pt) => {
      if (active && pt) setReferencePoint(pt);
    });
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  useEffect(() => {
    if (!liveTracking) return;
    let stopTracking: (() => void) | undefined;
    let cancelled = false;

    void startLiveLocationTracking({
      onLocation: (pt) => {
        if (cancelled) return;
        setLocationDenied(false);
        setReferencePoint(pt);
        setSortBy('nearest');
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

  const handleDetectGps = async () => {
    setDetectingGps(true);
    setIsSearching(true);
    const gps = await detectDeviceGeoPoint();
    if (gps) {
      setLocationDenied(false);
      setReferencePoint(gps);
    } else {
      setLocationDenied(true);
      const inferred = inferCoordinatesFromAddress(undefined, undefined, currentUser?.city || 'Bengaluru');
      setReferencePoint({ lat: inferred.lat, lng: inferred.lng, label: inferred.label });
    }
    setSortBy('nearest');
    setDetectingGps(false);
    setIsSearching(false);
  };

  const [livePlaces, setLivePlaces] = useState<GeoPoint[]>([]);

  useEffect(() => {
    const clean = cityQuery.trim();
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
  }, [cityQuery, referencePoint?.lat, referencePoint?.lng]);

  const locationSuggestions = useMemo(() => {
    const base = searchLocationSuggestions(cityQuery, 4);
    const merged = [...base];
    for (const pt of livePlaces) {
      if (!merged.some((m) => m.label.toLowerCase() === pt.label.toLowerCase())) {
        merged.push(pt);
      }
    }
    return merged.slice(0, 5);
  }, [cityQuery, livePlaces]);

  const proGuestApartmentIds = useMemo(
    () => new Set(getProGuestApartmentIds(bookings, currentUser?.id, currentUser?.email)),
    [bookings, currentUser]
  );

  const activeFilterCount =
    (selectedCity !== 'All' ? 1 : 0) +
    (maxPriceInr < 100000 ? 1 : 0) +
    (instantOnly ? 1 : 0) +
    (proOwnerOnly ? 1 : 0) +
    (travelersChoiceOnly ? 1 : 0) +
    (rooms > 1 ? 1 : 0) +
    selectedAmenities.length;

  const cities = useMemo(() => {
    const publishedCities = Array.from(
      new Set(apartments.filter((a) => a.status === 'published').map((a) => a.city))
    );
    return ['All', ...publishedCities];
  }, [apartments]);

  const datesValid = isValidIsoDateRange(checkInDate, checkOutDate);
  const stayDates = useMemo(
    () => (datesValid ? getEachStayDate(checkInDate, checkOutDate) : []),
    [checkInDate, checkOutDate, datesValid]
  );

  const totalGuests = adults + children;

  const filteredWithDistance = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    const list = apartments
      .filter((apt) => {
        if (apt.status !== 'published') return false;
        if (selectedCity !== 'All' && apt.city !== selectedCity) return false;
        if (
          q &&
          !`${apt.city} ${apt.neighborhood} ${apt.address} ${apt.title} ${apt.category} ${apt.hostName}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        if (apt.maxGuests < totalGuests) return false;
        if (apt.rooms < rooms) return false;
        if (apt.nightlyRatePaise > maxPriceInr * 100) return false;
        if (instantOnly && !apt.instantBook) return false;
        if (proOwnerOnly && !isProOwnerRating(apt.hostRating)) return false;
        if (travelersChoiceOnly && !isTravelersChoiceApartment(apt)) return false;
        for (const d of stayDates) {
          const ov = apt.calendarOverrides[d];
          if (ov && (ov.status === 'blocked' || ov.status === 'booked')) {
            return false;
          }
        }
        for (const am of selectedAmenities) {
          if (!apt.amenities.some((a) => a.toLowerCase().includes(am.toLowerCase()))) {
            return false;
          }
        }
        return true;
      })
      .map((apt) => ({
        apartment: apt,
        distanceKm: calculateDistanceKm(
          referencePoint.lat,
          referencePoint.lng,
          apt.mapCoords.lat,
          apt.mapCoords.lng
        ),
      }));

    if (sortBy === 'nearest') {
      return [...list].sort((a, b) => a.distanceKm - b.distanceKm);
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.apartment.nightlyRatePaise - b.apartment.nightlyRatePaise);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.apartment.nightlyRatePaise - a.apartment.nightlyRatePaise);
    }
    if (sortBy === 'rating') {
      return [...list].sort((a, b) => b.apartment.rating - a.apartment.rating);
    }
    return list;
  }, [
    apartments,
    selectedCity,
    debouncedQuery,
    totalGuests,
    rooms,
    maxPriceInr,
    instantOnly,
    proOwnerOnly,
    travelersChoiceOnly,
    stayDates,
    selectedAmenities,
    sortBy,
    referencePoint,
  ]);

  const resetAllFilters = () => {
    setSelectedCity('All');
    setCityQuery('');
    setMaxPriceInr(100000);
    setInstantOnly(false);
    setProOwnerOnly(false);
    setTravelersChoiceOnly(false);
    setSelectedAmenities([]);
    setAdults(2);
    setChildren(0);
    setRooms(1);
    setSortBy('recommended');
  };

  const toggleAmenity = (am: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]
    );
  };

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

  const selectedMapItem =
    filteredWithDistance.find((item) => item.apartment.id === selectedMapAptId) ||
    filteredWithDistance[0];

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="SEARCH & GOOGLE MAPS" note="Nearest Properties & Smooth Search" />
      <AppHeader
        title="Search Stays"
        subtitle={`${filteredWithDistance.length} available • Near ${referencePoint.label}`}
        onBack={() => router.back()}
        rightAction={
          <View style={styles.viewToggle}>
            <TouchableOpacity
              onPress={() => setViewMode('list')}
              style={[styles.toggleBtn, viewMode === 'list' && styles.toggleActive]}
            >
              <Ionicons
                name="list"
                size={16}
                color={viewMode === 'list' ? BrandColors.white : BrandColors.deepNavy}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setViewMode('map')}
              style={[styles.toggleBtn, viewMode === 'map' && styles.toggleActive]}
            >
              <Ionicons
                name="map"
                size={16}
                color={viewMode === 'map' ? BrandColors.white : BrandColors.deepNavy}
              />
            </TouchableOpacity>
          </View>
        }
      />

      <View style={styles.container}>
        <InputField
          placeholder="Search city, street address, neighborhood, or title..."
          value={cityQuery}
          onFocus={() => setQueryFocused(true)}
          onChangeText={(txt) => {
            setCityQuery(txt);
            setQueryFocused(true);
          }}
          rightSlot={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {cityQuery ? (
                <TouchableOpacity
                  onPress={() => {
                    setCityQuery('');
                    setQueryFocused(false);
                  }}
                >
                  <Ionicons name="close-circle" size={18} color={SemanticColors.textMuted} />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={handleDetectGps}>
                <Ionicons name="locate" size={19} color={BrandColors.deepNavy} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowFilters((s) => !s)}>
                <Ionicons
                  name={showFilters ? 'chevron-up' : 'options-outline'}
                  size={20}
                  color={BrandColors.deepNavy}
                />
              </TouchableOpacity>
            </View>
          }
        />

        {queryFocused && cityQuery.trim().length > 0 && locationSuggestions.length > 0 ? (
          <Card style={styles.suggestCard}>
            {locationSuggestions.map((loc) => (
              <TouchableOpacity
                key={`srch_loc_${loc.label}`}
                onPress={() => {
                  setReferencePoint(loc);
                  setCityQuery(loc.label.split(',')[0]);
                  setSortBy('nearest');
                  setViewMode('map');
                  setQueryFocused(false);
                }}
                style={styles.suggestRow}
              >
                <Ionicons name="location-outline" size={16} color={SemanticColors.info} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.suggestTitle}>{loc.label}</Text>
                  <Text style={styles.suggestSub}>Set map center &amp; calculate distances</Text>
                </View>
              </TouchableOpacity>
            ))}
          </Card>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cityRow}
        >
          <TouchableOpacity
            onPress={() => setShowFilters((s) => !s)}
            style={[styles.chip, (showFilters || activeFilterCount > 0) && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                (showFilters || activeFilterCount > 0) && styles.chipTextActive,
              ]}
            >
              {showFilters ? 'Hide Filters' : `Filters${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
            </Text>
          </TouchableOpacity>
          {cities.map((city) => {
            const active = selectedCity === city;
            return (
              <TouchableOpacity
                key={city}
                onPress={() => {
                  setSelectedCity(city);
                  if (city !== 'All') {
                    const pt = inferCoordinatesFromAddress(undefined, undefined, city);
                    setReferencePoint({ lat: pt.lat, lng: pt.lng, label: pt.label });
                  }
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{city}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cityRow}
        >
          {(
            [
              ['nearest', 'Nearest First'],
              ['recommended', 'Recommended'],
              ['price_asc', 'Price: Low–High'],
              ['price_desc', 'Price: High–Low'],
              ['rating', "Traveler's Top Rated"],
            ] as [SortOption, string][]
          ).map(([key, label]) => {
            const active = sortBy === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setSortBy(key)}
                style={[styles.sortChip, active && styles.sortChipActive]}
              >
                <Text style={[styles.sortText, active && styles.sortTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {showFilters ? (
          <Card style={styles.filterCard}>
            <StayDateRangePicker
              label="Stay Dates"
              checkInDate={checkInDate}
              checkOutDate={checkOutDate}
              onChangeRange={(nextIn, nextOut) => {
                setCheckInDate(nextIn);
                setCheckOutDate(nextOut);
              }}
            />

            <Stepper label="Adults" value={adults} min={1} max={8} onChange={setAdults} />
            <Stepper label="Children" value={children} min={0} max={6} onChange={setChildren} />
            <Stepper label="Min Rooms" value={rooms} min={1} max={5} onChange={setRooms} />

            <Text style={styles.subLabel}>Max Nightly Price</Text>
            <View style={styles.pricePills}>
              {[
                [4500, 'Up to ₹4,500'],
                [6500, 'Up to ₹6,500'],
                [100000, 'Any Price'],
              ].map(([cap, label]) => (
                <TouchableOpacity
                  key={String(cap)}
                  onPress={() => setMaxPriceInr(Number(cap))}
                  style={[styles.chip, maxPriceInr === Number(cap) && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, maxPriceInr === Number(cap) && styles.chipTextActive]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Instant Booking Only</Text>
              <Switch
                value={instantOnly}
                onValueChange={setInstantOnly}
                trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
                thumbColor={BrandColors.deepNavy}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Pro Owner (4.85+ Rating)</Text>
              <Switch
                value={proOwnerOnly}
                onValueChange={setProOwnerOnly}
                trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
                thumbColor={BrandColors.deepNavy}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Traveler&apos;s Choice Only</Text>
              <Switch
                value={travelersChoiceOnly}
                onValueChange={setTravelersChoiceOnly}
                trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
                thumbColor={BrandColors.deepNavy}
              />
            </View>

            <Text style={styles.subLabel}>Amenities</Text>
            <View style={styles.amenityWrap}>
              {AMENITY_FILTERS.map((am) => {
                const active = selectedAmenities.includes(am);
                return (
                  <TouchableOpacity
                    key={am}
                    onPress={() => toggleAmenity(am)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{am}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>
        ) : null}

        {isSearching || isLoadingApartments ? (
          <PropertyFeedSkeleton count={3} />
        ) : filteredWithDistance.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No apartments match these filters"
            message="Try widening your price cap, guest count, or clearing amenity filters."
            actionTitle="Reset Filters"
            onAction={resetAllFilters}
          />
        ) : viewMode === 'list' ? (
          filteredWithDistance.map(({ apartment: apt, distanceKm }, idx) => (
            <AnimatedPropertyCard key={apt.id} index={idx}>
              <ApartmentCard
                apartment={apt}
                isSaved={savedIds.includes(apt.id)}
                isProGuest={proGuestApartmentIds.has(apt.id)}
                distanceKm={distanceKm}
                onToggleSave={() => {
                  if (!requireAccountForActivity('save properties', '/(guest)/search')) return;
                  toggleSaved(apt.id);
                }}
                onPress={() =>
                  router.push({
                    pathname: '/(guest)/listing/[id]',
                    params: {
                      id: apt.id,
                      checkInDate,
                      checkOutDate,
                      adults: String(adults),
                      children: String(children),
                    },
                  })
                }
              />
            </AnimatedPropertyCard>
          ))
        ) : (
          <View>
            <PropertyMapView
              items={filteredWithDistance}
              selectedId={selectedMapItem?.apartment.id}
              onSelectApartment={(id) => setSelectedMapAptId(id)}
              onOpenListing={(id) =>
                router.push({
                  pathname: '/(guest)/listing/[id]',
                  params: {
                    id,
                    checkInDate,
                    checkOutDate,
                    adults: String(adults),
                    children: String(children),
                  },
                })
              }
              referencePoint={referencePoint}
              onSelectReferencePoint={(pt) => {
                setLiveTracking(false);
                setReferencePoint(pt);
                setSortBy('nearest');
              }}
              onDetectGps={handleDetectGps}
              detectingGps={detectingGps}
              liveTracking={liveTracking}
              onToggleLiveTracking={() => {
                setLocationDenied(false);
                setLiveTracking((v) => !v);
              }}
              locationDenied={locationDenied}
            />
            {selectedMapItem ? (
              <ApartmentCard
                apartment={selectedMapItem.apartment}
                isSaved={savedIds.includes(selectedMapItem.apartment.id)}
                isProGuest={proGuestApartmentIds.has(selectedMapItem.apartment.id)}
                distanceKm={selectedMapItem.distanceKm}
                onToggleSave={() => {
                  if (!requireAccountForActivity('save properties', '/(guest)/search')) return;
                  toggleSaved(selectedMapItem.apartment.id);
                }}
                onPress={() =>
                  router.push({
                    pathname: '/(guest)/listing/[id]',
                    params: {
                      id: selectedMapItem.apartment.id,
                      checkInDate,
                      checkOutDate,
                      adults: String(adults),
                      children: String(children),
                    },
                  })
                }
              />
            ) : null}
          </View>
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: SemanticColors.background,
    borderRadius: Radii.pill,
    padding: 3,
    gap: 2,
  },
  toggleBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radii.pill },
  toggleActive: { backgroundColor: BrandColors.deepNavy },
  cityRow: { gap: 8, paddingBottom: Spacing.md },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  chipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  chipText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  chipTextActive: { color: BrandColors.white },
  sortChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.surfaceMuted,
  },
  sortChipActive: { backgroundColor: BrandColors.warmGoldSoft },
  sortText: { fontSize: 11, fontWeight: '700', color: SemanticColors.textSecondary },
  sortTextActive: { color: BrandColors.warmGoldDark },
  filterCard: { marginBottom: Spacing.lg },
  subLabel: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
    marginTop: Spacing.sm,
    marginBottom: 8,
  },
  pricePills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  switchLabel: { ...Typography.bodyMedium, color: BrandColors.charcoal },
  amenityWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestCard: { padding: Spacing.xs, marginBottom: Spacing.md, gap: 2 },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  suggestTitle: { ...Typography.bodySemi, fontSize: 13, color: BrandColors.deepNavy },
  suggestSub: { ...Typography.caption, fontSize: 11, color: SemanticColors.textSecondary },
});
