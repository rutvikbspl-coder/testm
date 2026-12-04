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
import {
  addDaysIso,
  calculateNights,
  formatInrFromPaise,
  getEachStayDate,
  isValidIsoDateRange,
} from '../../src/utils/format';

const AMENITY_FILTERS = ['Wi-Fi', 'Full Kitchen', 'Air Conditioning', 'Workspace', 'Parking'];
type SortOption = 'recommended' | 'price_asc' | 'price_desc' | 'rating';

export default function GuestSearchScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { apartments, savedIds, toggleSaved } = useAppState();
  const [cityQuery, setCityQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('All');
  const [checkInDate, setCheckInDate] = useState('2026-12-10');
  const [checkOutDate, setCheckOutDate] = useState('2026-12-13');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [rooms, setRooms] = useState(1);
  const [maxPriceInr, setMaxPriceInr] = useState(100000);
  const [instantOnly, setInstantOnly] = useState(false);
  const [minHostRating, setMinHostRating] = useState(4.5);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [viewMode, setViewMode] = useState<'list' | 'map'>(mode === 'map' ? 'map' : 'list');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedMapAptId, setSelectedMapAptId] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'map' || mode === 'list') {
      setViewMode(mode);
    }
  }, [mode]);

  const activeFilterCount =
    (selectedCity !== 'All' ? 1 : 0) +
    (maxPriceInr < 100000 ? 1 : 0) +
    (instantOnly ? 1 : 0) +
    (minHostRating >= 4.8 ? 1 : 0) +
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

  const filtered = useMemo(() => {
    const list = apartments.filter((apt) => {
      if (apt.status !== 'published') return false;
      if (selectedCity !== 'All' && apt.city !== selectedCity) return false;
      if (
        cityQuery.trim() &&
        !`${apt.city} ${apt.neighborhood} ${apt.title}`
          .toLowerCase()
          .includes(cityQuery.trim().toLowerCase())
      ) {
        return false;
      }
      if (apt.maxGuests < totalGuests) return false;
      if (apt.rooms < rooms) return false;
      if (apt.nightlyRatePaise > maxPriceInr * 100) return false;
      if (instantOnly && !apt.instantBook) return false;
      if (apt.hostRating < minHostRating) return false;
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
    });
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.nightlyRatePaise - b.nightlyRatePaise);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.nightlyRatePaise - a.nightlyRatePaise);
    }
    if (sortBy === 'rating') {
      return [...list].sort((a, b) => b.rating - a.rating);
    }
    return list;
  }, [
    apartments,
    selectedCity,
    cityQuery,
    totalGuests,
    rooms,
    maxPriceInr,
    instantOnly,
    minHostRating,
    stayDates,
    selectedAmenities,
    sortBy,
  ]);

  const resetAllFilters = () => {
    setSelectedCity('All');
    setCityQuery('');
    setMaxPriceInr(100000);
    setInstantOnly(false);
    setMinHostRating(4.5);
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

  const selectedMapApt = filtered.find((a) => a.id === selectedMapAptId) || filtered[0];

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="SEARCH" note="List & Interactive Map View" />
      <AppHeader
        title="Search Apartments"
        subtitle={`${filtered.length} available stays`}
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
          placeholder="Search destination, neighborhood or apartment..."
          value={cityQuery}
          onChangeText={setCityQuery}
          rightSlot={
            <TouchableOpacity onPress={() => setShowFilters((s) => !s)}>
              <Ionicons
                name={showFilters ? 'chevron-up' : 'options-outline'}
                size={20}
                color={BrandColors.deepNavy}
              />
            </TouchableOpacity>
          }
        />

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
                onPress={() => setSelectedCity(city)}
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
              ['recommended', 'Recommended'],
              ['price_asc', 'Price: Low–High'],
              ['price_desc', 'Price: High–Low'],
              ['rating', 'Top Rated'],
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
              <Text style={styles.switchLabel}>Host Rating 4.8+</Text>
              <Switch
                value={minHostRating >= 4.8}
                onValueChange={(v) => setMinHostRating(v ? 4.8 : 4.5)}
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

        {filtered.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No apartments match these filters"
            message="Try widening your price cap, guest count, or clearing amenity filters."
            actionTitle="Reset Filters"
            onAction={resetAllFilters}
          />
        ) : viewMode === 'list' ? (
          filtered.map((apt) => (
            <ApartmentCard
              key={apt.id}
              apartment={apt}
              isSaved={savedIds.includes(apt.id)}
              onToggleSave={() => toggleSaved(apt.id)}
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
          ))
        ) : (
          <View>
            <View style={styles.mapCanvas}>
              <Text style={styles.mapTitle}>Interactive India City Pin Map (Demo)</Text>
              <Text style={styles.mapSub}>
                Live Google Maps SDK loads in Phase 2 EAS build. Tap any price pin below:
              </Text>
              {filtered.map((apt) => {
                const isSelected = selectedMapApt?.id === apt.id;
                return (
                  <TouchableOpacity
                    key={apt.id}
                    onPress={() => setSelectedMapAptId(apt.id)}
                    style={[
                      styles.mapPin,
                      {
                        left: `${apt.mapCoords.xPercent}%`,
                        top: `${apt.mapCoords.yPercent}%`,
                      },
                      isSelected && styles.mapPinActive,
                    ]}
                  >
                    <Text style={[styles.mapPinText, isSelected && styles.mapPinTextActive]}>
                      {formatInrFromPaise(apt.nightlyRatePaise)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cityRow}
            >
              {filtered.map((apt) => {
                const isSelected = selectedMapApt?.id === apt.id;
                return (
                  <TouchableOpacity
                    key={`pinchip_${apt.id}`}
                    onPress={() => setSelectedMapAptId(apt.id)}
                    style={[styles.chip, isSelected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      {apt.city} • {formatInrFromPaise(apt.nightlyRatePaise)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {selectedMapApt ? (
              <ApartmentCard
                apartment={selectedMapApt}
                isSaved={savedIds.includes(selectedMapApt.id)}
                onToggleSave={() => toggleSaved(selectedMapApt.id)}
                onPress={() =>
                  router.push({
                    pathname: '/(guest)/listing/[id]',
                    params: {
                      id: selectedMapApt.id,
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
  dateRow: { flexDirection: 'row', gap: 10 },
  dateCol: { flex: 1 },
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
  mapCanvas: {
    height: 300,
    borderRadius: Radii.lg,
    backgroundColor: '#DCE5F0',
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    padding: Spacing.md,
    position: 'relative',
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  mapTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  mapSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  mapPin: {
    position: 'absolute',
    backgroundColor: BrandColors.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: BrandColors.deepNavy,
  },
  mapPinActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.warmGold,
  },
  mapPinText: { fontSize: 12, fontWeight: '800', color: BrandColors.deepNavy },
  mapPinTextActive: { color: BrandColors.warmGold },
});

