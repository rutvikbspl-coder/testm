import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RoamverlyWordmark } from '../../../src/components/RoamverlyLogo';
import { ApartmentCard } from '../../../src/components/ApartmentCard';
import { Badge, Card, DemoBanner, EmptyState, ScreenWrapper, SectionHeader } from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { PropertyCategory } from '../../../src/types/models';
import { formatShortDate, getBookingStatusMeta } from '../../../src/utils/format';

const CATEGORIES: ('All' | PropertyCategory)[] = [
  'All',
  'Serviced Loft',
  'Boutique Studio',
  'Family Suite',
  'Skyline Penthouse',
  'Heritage Home',
  'Workation Flat',
];

export default function GuestExploreScreen() {
  const { apartments, bookings, savedIds, toggleSaved, notifications, currentUser, switchRole, logout } =
    useAppState();
  const [selectedCategory, setSelectedCategory] = useState<'All' | PropertyCategory>('All');
  const isAlsoHost = Boolean(currentUser?.roles.includes('host'));

  const unreadNotifs = notifications.filter((n) => n.recipientRole === 'guest' && !n.read).length;

  const nextTrip = useMemo(() => {
    const guestId = currentUser?.id;
    return bookings.find(
      (b) =>
        (b.guestId === guestId ||
          (guestId === 'usr_guest_01' && b.guestEmail === 'guest.demo@roamverly.example')) &&
        ['checked_in', 'awaiting_payment', 'confirmed', 'awaiting_host_approval'].includes(b.status)
    );
  }, [bookings, currentUser]);

  const publishedApartments = useMemo(
    () =>
      apartments.filter(
        (a) =>
          a.status === 'published' &&
          (selectedCategory === 'All' || a.category === selectedCategory)
      ),
    [apartments, selectedCategory]
  );

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="GUEST"
        note={`Signed in as ${currentUser?.name || 'Demo Guest'}`}
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />

      <View style={styles.topBar}>
        <RoamverlyWordmark size="sm" />
        <View style={styles.topActions}>
          <TouchableOpacity
            onPress={() => {
              if (isAlsoHost) {
                switchRole('host');
                router.replace('/(host)/dashboard');
              } else {
                router.push('/(guest)/become-host');
              }
            }}
            style={styles.hostModePill}
          >
            <Ionicons name="key-outline" size={14} color={BrandColors.deepNavy} />
            <Text style={styles.hostModeText}>
              {isAlsoHost ? 'Switch to hosting' : 'Become a Host'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(guest)/notifications')}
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
        <View style={styles.searchPill}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(guest)/search')}
            style={styles.searchPillMain}
          >
            <Ionicons name="search" size={20} color={BrandColors.deepNavy} />
            <View style={styles.searchTextWrap}>
              <Text style={styles.searchTitle}>Where to next?</Text>
              <Text style={styles.searchSub}>Destination • Dates • Guests • Instant Book</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() =>
              router.push({ pathname: '/(guest)/search', params: { mode: 'map' } })
            }
            style={styles.filterIconBox}
            accessibilityLabel="Open Map Search"
          >
            <Ionicons name="map-outline" size={18} color={BrandColors.deepNavy} />
          </TouchableOpacity>
        </View>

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

        <Card style={styles.promoBanner}>
          <View style={styles.promoRow}>
            <View style={styles.promoCopy}>
              <Badge
                label="LIMITED DEMO OFFER"
                bg="rgba(233,162,59,0.22)"
                fg={BrandColors.warmGold}
              />
              <Text style={styles.promoTitle}>Save ₹500 on your next stay</Text>
              <Text style={styles.promoDesc}>
                Apply code ROAM500 at checkout or book 7+ nights for up to 18% off.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push('/(guest)/search')}
              style={styles.promoCta}
            >
              <Text style={styles.promoCtaText}>Browse</Text>
            </TouchableOpacity>
          </View>
        </Card>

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
                onPress={() => setSelectedCategory(cat)}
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
          title={selectedCategory === 'All' ? 'Featured Apartments' : selectedCategory}
          actionLabel="Map & Filters"
          onAction={() => router.push('/(guest)/search')}
        />

        {publishedApartments.length === 0 ? (
          <EmptyState
            icon="home-outline"
            title={`No ${selectedCategory} stays published`}
            message="Switch categories or publish one in Host Mode to see it here."
            actionTitle="Show All Stays"
            onAction={() => setSelectedCategory('All')}
          />
        ) : (
          publishedApartments.map((apt) => (
            <ApartmentCard
              key={apt.id}
              apartment={apt}
              isSaved={savedIds.includes(apt.id)}
              onToggleSave={() => toggleSaved(apt.id)}
              onPress={() =>
                router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } })
              }
            />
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
  hostModePill: {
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
  hostModeText: {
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
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.white,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    gap: 12,
    marginBottom: Spacing.lg,
  },
  searchPillMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchTextWrap: { flex: 1 },
  searchTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  searchSub: { ...Typography.caption, color: SemanticColors.textSecondary },
  filterIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  promoBanner: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
    marginBottom: Spacing.lg,
  },
  promoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  promoCopy: { flex: 1 },
  promoTitle: { ...Typography.h3, color: BrandColors.white, marginTop: 8 },
  promoDesc: { ...Typography.caption, color: '#CBD5E1', marginTop: 3 },
  promoCta: {
    backgroundColor: BrandColors.warmGold,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.md,
  },
  promoCtaText: { color: BrandColors.deepNavy, fontWeight: '800', fontSize: 13 },
  catScroll: { gap: 8, paddingBottom: Spacing.lg },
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

