import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RoamverlyWordmark } from '../../../src/components/RoamverlyLogo';
import {
  Badge,
  Button,
  Card,
  DemoBanner,
  ScreenWrapper,
  SectionHeader,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { formatInrFromPaise, formatShortDate, getBookingStatusMeta } from '../../../src/utils/format';

export default function HostDashboardScreen() {
  const {
    currentUser,
    apartments,
    bookings,
    notifications,
    conversations,
    reviews,
    switchRole,
    logout,
  } = useAppState();

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const myListings = apartments.filter((a) => a.hostId === hostId);
  const myListingIds = new Set(myListings.map((a) => a.id));
  const myBookings = bookings.filter((b) => b.hostId === hostId);
  const myReviews = reviews.filter((r) => myListingIds.has(r.apartmentId) && !r.hiddenByAdmin);
  const avgReviewRating =
    myReviews.length > 0
      ? (myReviews.reduce((s, r) => s + r.rating, 0) / myReviews.length).toFixed(1)
      : currentUser?.hostProfile?.rating?.toFixed(1) || '4.9';

  const pendingRequests = myBookings.filter((b) => b.status === 'awaiting_host_approval');
  const activeStays = myBookings.filter((b) => b.status === 'checked_in');
  const upcomingArrivals = myBookings.filter((b) => b.status === 'confirmed');
  const waiting8hSettlement = myBookings.filter(
    (b) => b.paymentStatus === 'captured' && b.settlementStatus !== 'settled'
  );
  const paidHostBookings = myBookings.filter((b) => b.paymentStatus === 'captured');
  const commissionTotalPaise = paidHostBookings.reduce((sum, b) => sum + b.commissionPaise, 0);
  const adminHeldGrossPaise = waiting8hSettlement.reduce((sum, b) => sum + b.grossAmountPaise, 0);
  const heldNetPaise = waiting8hSettlement.reduce((sum, b) => sum + b.hostPayablePaise, 0);
  const settledTotalPaise = paidHostBookings
    .filter((b) => b.settlementStatus === 'settled')
    .reduce((sum, b) => sum + b.hostPayablePaise, 0);

  const unreadNotifs = notifications.filter((n) => n.recipientRole === 'host' && !n.read).length;
  const unreadChats = conversations
    .filter((c) => c.hostId === hostId || c.hostId === currentUser?.id)
    .reduce((s, c) => s + c.unreadForHost, 0);

  const guestInterestAlerts = notifications.filter(
    (n) =>
      n.recipientRole === 'host' &&
      !n.read &&
      (n.title.includes('Guest Viewing') || n.title.includes('Guest Searched'))
  );

  const liveReminders = [
    guestInterestAlerts.length > 0
      ? {
          id: 'rem_interest',
          icon: 'eye-outline' as const,
          text: `${guestInterestAlerts[0].body}`,
          onPress: () => router.push('/(host)/notifications'),
        }
      : null,
    pendingRequests.length > 0
      ? {
          id: 'rem_req',
          icon: 'time-outline' as const,
          text: `${pendingRequests.length} pending booking request(s) awaiting approval`,
          onPress: () => router.push('/(host)/bookings'),
        }
      : null,
    activeStays.length > 0
      ? {
          id: 'rem_out',
          icon: 'log-out-outline' as const,
          text: `${activeStays.length} active stay(s) — verify check-out to start 8h payout timer`,
          onPress: () =>
            router.push({ pathname: '/(host)/booking/[id]', params: { id: activeStays[0].id } }),
        }
      : null,
    waiting8hSettlement.length > 0
      ? {
          id: 'rem_8h',
          icon: 'wallet-outline' as const,
          text: `${formatInrFromPaise(adminHeldGrossPaise)} held in Admin Escrow → ${formatInrFromPaise(heldNetPaise)} net releases after 8h`,
          onPress: () => router.push('/(host)/earnings'),
        }
      : null,
    unreadChats > 0
      ? {
          id: 'rem_chat',
          icon: 'chatbubble-ellipses-outline' as const,
          text: `${unreadChats} unread guest message(s) — reply to maintain 98% response rate`,
          onPress: () => router.push('/(host)/messages'),
        }
      : null,
  ].filter(Boolean) as {
    id: string;
    icon: keyof typeof Ionicons.glyphMap;
    text: string;
    onPress: () => void;
  }[];

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="OWNER"
        note={currentUser?.hostProfile?.businessName || 'Owner Workspace'}
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />

      <View style={styles.headerContainer}>
        <View style={styles.topBar}>
          <View style={styles.logoWrap}>
            <RoamverlyWordmark size="sm" />
          </View>
          <View style={styles.topActions}>
            <TouchableOpacity
              onPress={() => router.push('/(host)/messages')}
              style={styles.bellBtn}
              accessibilityLabel="Guest Messages"
            >
              <Ionicons name="chatbubble-ellipses-outline" size={19} color={BrandColors.deepNavy} />
              {unreadChats > 0 ? <View style={styles.dot} /> : null}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(host)/notifications')}
              style={styles.bellBtn}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={20} color={BrandColors.deepNavy} />
              {unreadNotifs + liveReminders.length > 0 ? <View style={styles.dot} /> : null}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.headerActionStrip}>
          <TouchableOpacity
            onPress={() => router.push('/(host)/profile')}
            style={styles.headerActionBtn}
            activeOpacity={0.85}
          >
            <Ionicons name="person-circle-outline" size={16} color={BrandColors.deepNavy} />
            <Text style={styles.headerActionText}>Owner Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              switchRole('guest');
              router.replace('/(guest)/explore');
            }}
            style={[styles.headerActionBtn, styles.headerActionBtnAccent]}
            activeOpacity={0.85}
          >
            <Ionicons name="compass-outline" size={16} color={BrandColors.warmGoldDark} />
            <Text style={styles.headerActionAccentText}>Explore Stays</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.wrap}>
        <Card style={styles.verifyCard}>
          <View style={styles.verifyRow}>
            <View style={{ flex: 1 }}>
              <Badge
                label="PROVIDER VERIFIED • ADMIN ESCROW +8H"
                bg="rgba(233,162,59,0.22)"
                fg={BrandColors.warmGold}
              />
              <Text style={styles.bizName}>
                {currentUser?.hostProfile?.businessName || 'Veranda Living Residences'}
              </Text>
              <Text style={styles.bankSub}>
                Payout Bank: {currentUser?.hostProfile?.payoutBankLabel || 'HDFC Bank •••• 4821'}
              </Text>
              <Text style={styles.bankSub}>
                Admin Hold → Owner Net (Gross − Commission): {formatInrFromPaise(commissionTotalPaise)} deducted • Platform fee: ₹1,000 fixed
              </Text>
            </View>
          </View>
        </Card>

        {liveReminders.length > 0 ? (
          <Card style={styles.reminderCard}>
            <View style={styles.reminderHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="alarm-outline" size={18} color={BrandColors.warmGoldDark} />
                <Text style={styles.reminderTitle}>Live Reminders ({liveReminders.length})</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/(host)/notifications')}>
                <Text style={styles.reminderLink}>Alerts →</Text>
              </TouchableOpacity>
            </View>
            {liveReminders.map((rem) => (
              <TouchableOpacity key={rem.id} onPress={rem.onPress} style={styles.reminderRow}>
                <Ionicons name={rem.icon} size={16} color={BrandColors.deepNavy} />
                <Text style={styles.reminderText}>{rem.text}</Text>
                <Ionicons name="chevron-forward" size={15} color={SemanticColors.textMuted} />
              </TouchableOpacity>
            ))}
          </Card>
        ) : null}

        <View style={styles.kpiGrid}>
          <Card onPress={() => router.push('/(host)/listings')} style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{myListings.length}</Text>
            <Text style={styles.kpiLabel}>My Apartments</Text>
          </Card>
          <Card onPress={() => router.push('/(host)/bookings')} style={styles.kpiCard}>
            <Text style={styles.kpiVal}>
              {upcomingArrivals.length}/{activeStays.length}
            </Text>
            <Text style={styles.kpiLabel}>Arrivals / In-House</Text>
          </Card>
          <Card onPress={() => router.push('/(host)/earnings')} style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{formatInrFromPaise(adminHeldGrossPaise)}</Text>
            <Text style={styles.kpiLabel}>Admin Escrow Hold</Text>
          </Card>
          <Card onPress={() => router.push('/(host)/earnings')} style={styles.kpiCard}>
            <Text style={[styles.kpiVal, { color: SemanticColors.success }]}>
              {formatInrFromPaise(settledTotalPaise)}
            </Text>
            <Text style={styles.kpiLabel}>Owner Received (+8h)</Text>
          </Card>
        </View>

        <View style={styles.quickRow}>
          <Button
            title="Escrow & Payouts"
            variant="gold"
            size="sm"
            icon="wallet-outline"
            onPress={() => router.push('/(host)/earnings')}
            style={{ flex: 1 }}
          />
          <Button
            title={`Inbox (${unreadChats})`}
            variant="outline"
            size="sm"
            icon="chatbubble-outline"
            onPress={() => router.push('/(host)/messages')}
            style={{ flex: 1 }}
          />
        </View>

        <View style={styles.quickRow}>
          <Button
            title="+ Add Listing"
            variant="outline"
            size="sm"
            icon="add-circle-outline"
            onPress={() => router.push('/(host)/listing-form')}
            style={{ flex: 1 }}
          />
          <Button
            title="Calendar & Rates"
            variant="outline"
            size="sm"
            icon="calendar-outline"
            onPress={() => router.push('/(host)/calendar')}
            style={{ flex: 1 }}
          />
        </View>

        <SectionHeader
          title={`Today & Action Queue (${pendingRequests.length + activeStays.length + upcomingArrivals.length})`}
          actionLabel="All Bookings"
          onAction={() => router.push('/(host)/bookings')}
        />

        {[...pendingRequests, ...activeStays, ...upcomingArrivals].slice(0, 5).map((b) => {
          const meta = getBookingStatusMeta(b.status);
          return (
            <Card
              key={b.id}
              onPress={() =>
                router.push({ pathname: '/(host)/booking/[id]', params: { id: b.id } })
              }
              style={styles.bookingCard}
            >
              <View style={styles.bookingTop}>
                <Text style={styles.bookingRef}>
                  {b.reference} • {b.guestName}
                </Text>
                <Badge label={meta.label} bg={meta.bg} fg={meta.fg} />
              </View>
              <Text style={styles.bookingApt}>{b.apartmentTitle}</Text>
              <Text style={styles.bookingMeta}>
                {formatShortDate(b.checkInDate)} → {formatShortDate(b.checkOutDate)} • Unit:{' '}
                {b.unitCode || 'Unassigned'} • Net {formatInrFromPaise(b.hostPayablePaise)}
              </Text>
            </Card>
          );
        })}

        <Card onPress={() => router.push('/(host)/reviews')} style={styles.reviewSummary}>
          <View style={styles.bookingTop}>
            <Text style={styles.bookingRef}>Guest Ratings & Reviews</Text>
            <Text style={styles.ratingBadge}>
              ★ {avgReviewRating} ({myReviews.length})
            </Text>
          </View>
          <Text style={styles.bookingMeta}>Tap to read and reply to recent guest reviews.</Text>
        </Card>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: BrandColors.white,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  logoWrap: {
    flex: 1,
    minWidth: 0,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  headerActionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerActionBtn: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
    paddingHorizontal: 10,
  },
  headerActionBtnAccent: {
    backgroundColor: BrandColors.warmGoldSoft,
    borderColor: 'rgba(233, 30, 90, 0.25)',
  },
  headerActionText: { fontSize: 12.5, fontWeight: '700', color: BrandColors.deepNavy },
  headerActionAccentText: { fontSize: 12.5, fontWeight: '700', color: BrandColors.warmGoldDark },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: SemanticColors.danger,
  },
  wrap: { padding: Spacing.lg, gap: 12 },
  verifyCard: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  verifyRow: { flexDirection: 'row', alignItems: 'center' },
  bizName: { ...Typography.h2, color: BrandColors.white, marginTop: 8 },
  bankSub: { ...Typography.caption, color: '#CBD5E1', marginTop: 3 },
  reminderCard: {
    backgroundColor: '#FFFDF8',
    borderColor: BrandColors.warmGold,
    gap: 8,
  },
  reminderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reminderTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  reminderLink: { fontSize: 12, fontWeight: '700', color: BrandColors.warmGoldDark },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  reminderText: { ...Typography.caption, color: BrandColors.charcoal, flex: 1 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.4%', padding: Spacing.md },
  kpiVal: { ...Typography.h2, color: BrandColors.deepNavy },
  kpiLabel: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: 10 },
  bookingCard: { padding: Spacing.md },
  bookingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bookingRef: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  bookingApt: { ...Typography.bodyMedium, color: BrandColors.charcoal, marginTop: 4 },
  bookingMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 3 },
  reviewSummary: { padding: Spacing.md },
  ratingBadge: { ...Typography.bodySemi, color: BrandColors.warmGoldDark },
});
