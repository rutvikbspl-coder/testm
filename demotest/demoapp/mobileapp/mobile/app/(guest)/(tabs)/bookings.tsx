import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AccountRequiredGate,
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  EmptyState,
  ScreenWrapper,
} from '../../../src/components/UI';
import { ListingImage } from '../../../src/components/ListingImage';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { resolveBookingAccessDetails } from '../../../src/utils/checkIn';
import { formatInrFromPaise, formatShortDate, getBookingStatusMeta } from '../../../src/utils/format';

type TabFilter = 'upcoming' | 'current' | 'completed' | 'cancelled';

export default function GuestBookingsScreen() {
  const { bookings, apartments, currentUser, logout } = useAppState();
  const [filter, setFilter] = useState<TabFilter>('upcoming');

  const allMine = useMemo(() => {
    const guestId = currentUser?.id;
    return bookings.filter(
      (b) =>
        b.guestId === guestId ||
        (guestId === 'usr_guest_01' && b.guestEmail === 'guest.demo@roamverly.example')
    );
  }, [bookings, currentUser]);

  const counts = useMemo(() => {
    const c: Record<TabFilter, number> = { upcoming: 0, current: 0, completed: 0, cancelled: 0 };
    for (const b of allMine) {
      if (['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(b.status)) {
        c.upcoming += 1;
      } else if (b.status === 'checked_in') {
        c.current += 1;
      } else if (['checked_out', 'completed'].includes(b.status)) {
        c.completed += 1;
      } else {
        c.cancelled += 1;
      }
    }
    return c;
  }, [allMine]);

  const myBookings = useMemo(() => {
    return allMine.filter((b) => {
      if (filter === 'upcoming') {
        return ['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(b.status);
      }
      if (filter === 'current') return b.status === 'checked_in';
      if (filter === 'completed') return ['checked_out', 'completed'].includes(b.status);
      return ['declined', 'expired', 'cancelled_by_guest', 'cancelled_by_host', 'no_show'].includes(
        b.status
      );
    });
  }, [allMine, filter]);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="GUEST TRIPS"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="My Bookings"
        subtitle="Manage stays, check-in guides & receipts"
        rightAction={
          currentUser ? (
            <Button
              title="Receipts"
              size="sm"
              variant="outline"
              onPress={() => router.push('/(guest)/payments')}
            />
          ) : undefined
        }
      />

      {!currentUser ? (
        <AccountRequiredGate
          title="View Trips & Check-In Guides"
          message="Create an account or sign in to manage bookings, payments, and smart lock PINs."
          redirectPath="/(guest)/bookings"
        />
      ) : (
      <View style={styles.wrap}>
        <View style={styles.tabs}>
          {(['upcoming', 'current', 'completed', 'cancelled'] as TabFilter[]).map((tab) => {
            const active = filter === tab;
            return (
              <TouchableOpacity
                key={tab}
                onPress={() => setFilter(tab)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab[0].toUpperCase() + tab.slice(1)} ({counts[tab]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {myBookings.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title={`No ${filter} bookings`}
            message="Explore Bistro & Bed stays to book your next visit."
            actionTitle="Explore Apartments"
            onAction={() => router.push('/(guest)/explore')}
          />
        ) : (
          myBookings.map((b) => {
            const meta = getBookingStatusMeta(b.status);
            const apt = apartments.find((a) => a.id === b.apartmentId);
            const access = apt ? resolveBookingAccessDetails(b, apt) : null;
            return (
              <Card
                key={b.id}
                onPress={() =>
                  router.push({ pathname: '/(guest)/booking/[id]', params: { id: b.id } })
                }
                style={styles.card}
              >
                <View style={styles.row}>
                  <ListingImage uri={b.apartmentImage} style={styles.thumb} label={b.apartmentCity} />
                  <View style={styles.info}>
                    <View style={styles.topRow}>
                      <Text style={styles.ref}>{b.reference}</Text>
                      <Badge label={meta.label} bg={meta.bg} fg={meta.fg} />
                    </View>
                    <Text style={styles.title} numberOfLines={1}>
                      {b.apartmentTitle}
                    </Text>
                    <Text style={styles.dates}>
                      {formatShortDate(b.checkInDate)} → {formatShortDate(b.checkOutDate)} ({b.nights}{' '}
                      nights)
                    </Text>
                    <Text style={styles.amount}>{formatInrFromPaise(b.grossAmountPaise)}</Text>
                    {access?.isUnlocked ? (
                      <View style={styles.keyChip}>
                        <Ionicons name="key-outline" size={12} color={BrandColors.warmGoldDark} />
                        <Text style={styles.keyChipText}>
                          Key ({access.roomAccessCode}) & Wi-Fi Ready
                        </Text>
                      </View>
                    ) : access && ['awaiting_host_approval', 'awaiting_payment'].includes(b.status) ? (
                      <View style={styles.keyChipMuted}>
                        <Ionicons name="lock-closed-outline" size={12} color={SemanticColors.textSecondary} />
                        <Text style={styles.keyChipMutedText}>Key & Wi-Fi unlock on confirm</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </View>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: Spacing.lg, flexWrap: 'wrap' },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  tabPillActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  tabText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  tabTextActive: { color: BrandColors.white },
  card: { marginBottom: Spacing.md, padding: Spacing.md },
  row: { flexDirection: 'row', gap: 12 },
  thumb: { width: 84, height: 84, borderRadius: Radii.md },
  info: { flex: 1, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ref: { ...Typography.caption, color: SemanticColors.textMuted, fontWeight: '700' },
  title: { ...Typography.h3, color: BrandColors.deepNavy },
  dates: { ...Typography.caption, color: SemanticColors.textSecondary },
  amount: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  keyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
  },
  keyChipText: { fontSize: 11, fontWeight: '700', color: BrandColors.warmGoldDark },
  keyChipMuted: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.surfaceMuted,
  },
  keyChipMutedText: { fontSize: 11, fontWeight: '600', color: SemanticColors.textSecondary },
});

