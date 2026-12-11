import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { StayDateRangePicker } from '../../../src/components/StayDateRangePicker';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  EmptyState,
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
  formatInrFromPaise,
  formatShortDate,
  getBookingStatusMeta,
  isValidIsoDateRange,
} from '../../../src/utils/format';

type HostFilter = 'all' | 'requests' | 'in_house' | 'upcoming' | 'past';

export default function HostBookingsScreen() {
  const {
    bookings,
    apartments,
    currentUser,
    createOfflineWalkInBooking,
    respondToBookingRequest,
    startConversationForBooking,
    confirmAction,
    logout,
  } = useAppState();

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const myListings = apartments.filter((a) => a.hostId === hostId);
  const [filter, setFilter] = useState<HostFilter>('all');
  const [query, setQuery] = useState('');
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkAptId, setWalkAptId] = useState(myListings[0]?.id || apartments[0]?.id || '');
  const selectedWalkApt = myListings.find((a) => a.id === walkAptId) || myListings[0] || apartments[0];
  const [walkUnitId, setWalkUnitId] = useState(selectedWalkApt?.units?.[0]?.id);
  const [walkGuest, setWalkGuest] = useState('Karan Mehta');
  const [walkPhone, setWalkPhone] = useState('+91 98451 99001');
  const [walkEmail, setWalkEmail] = useState('karan.mehta@example.com');
  const [walkInDate, setWalkInDate] = useState('2026-12-15');
  const [walkOutDate, setWalkOutDate] = useState('2026-12-17');
  const [walkAdults, setWalkAdults] = useState(2);
  const [walkAmountInr, setWalkAmountInr] = useState(
    String(Math.round(((selectedWalkApt?.nightlyRatePaise || 450000) * 2) / 100))
  );
  const [walkMethod, setWalkMethod] = useState<'UPI' | 'Card' | 'Offline'>('UPI');
  const [walkNotes, setWalkNotes] = useState('');
  const [walkError, setWalkError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();

  const handleSelectWalkApt = (aptId: string) => {
    setWalkAptId(aptId);
    const nextApt = myListings.find((a) => a.id === aptId) || selectedWalkApt;
    setWalkUnitId(nextApt?.units?.[0]?.id);
    const nights = isValidIsoDateRange(walkInDate, walkOutDate)
      ? calculateNights(walkInDate, walkOutDate)
      : 1;
    setWalkAmountInr(String(Math.round((((nextApt?.nightlyRatePaise || 450000) * nights)) / 100)));
  };

  const filtered = useMemo(() => {
    return bookings
      .filter((b) => b.hostId === hostId)
      .filter((b) => {
        if (filter === 'requests') return b.status === 'awaiting_host_approval';
        if (filter === 'in_house') return b.status === 'checked_in';
        if (filter === 'upcoming') return ['confirmed', 'awaiting_payment'].includes(b.status);
        if (filter === 'past')
          return ['checked_out', 'completed', 'cancelled_by_guest', 'declined', 'no_show'].includes(
            b.status
          );
        return true;
      })
      .filter((b) => {
        if (!query.trim()) return true;
        return `${b.reference} ${b.guestName} ${b.apartmentTitle}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      });
  }, [bookings, hostId, filter, query]);

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="OWNER BOOKINGS"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="Booking Management"
        subtitle="Requests, custom walk-ins, unit mapping & messaging"
        rightAction={
          <Button
            title={showWalkIn ? 'Close' : '+ Custom / Walk-In'}
            size="sm"
            variant="gold"
            onPress={() => setShowWalkIn((v) => !v)}
          />
        }
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        {showWalkIn && selectedWalkApt ? (
          <Card style={styles.walkInCard}>
            <Text style={styles.walkTitle}>Add Custom / Walk-In Guest Booking</Text>
            <Text style={styles.walkSub}>Choose listing & physical unit:</Text>
            <View style={styles.tabs}>
              {myListings.map((apt) => (
                <TouchableOpacity
                  key={apt.id}
                  onPress={() => handleSelectWalkApt(apt.id)}
                  style={[styles.tabPill, walkAptId === apt.id && styles.tabPillActive]}
                >
                  <Text style={[styles.tabText, walkAptId === apt.id && styles.tabTextActive]}>
                    {apt.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {selectedWalkApt.units.length > 0 ? (
              <View style={styles.tabs}>
                {selectedWalkApt.units.map((u) => (
                  <TouchableOpacity
                    key={u.id}
                    onPress={() => setWalkUnitId(u.id)}
                    style={[styles.tabPill, walkUnitId === u.id && styles.tabPillActive]}
                  >
                    <Text style={[styles.tabText, walkUnitId === u.id && styles.tabTextActive]}>
                      {u.unitCode}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            <InputField label="Guest Name" value={walkGuest} onChangeText={setWalkGuest} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Guest Phone"
                  value={walkPhone}
                  onChangeText={setWalkPhone}
                  keyboardType="phone-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Guest Email (optional)"
                  value={walkEmail}
                  onChangeText={setWalkEmail}
                  autoCapitalize="none"
                />
              </View>
            </View>
            <StayDateRangePicker
              label="Stay Dates"
              checkInDate={walkInDate}
              checkOutDate={walkOutDate}
              apartment={selectedWalkApt}
              allowBlockedDates
              onChangeRange={(nextIn, nextOut) => {
                setWalkInDate(nextIn);
                setWalkOutDate(nextOut);
                const nights = isValidIsoDateRange(nextIn, nextOut)
                  ? calculateNights(nextIn, nextOut)
                  : 1;
                setWalkAmountInr(String(Math.round((selectedWalkApt.nightlyRatePaise * nights) / 100)));
              }}
            />
            <View style={styles.tabs}>
              {[1, 2, 3, 7].map((n) => (
                <TouchableOpacity
                  key={n}
                  onPress={() => {
                    setWalkOutDate(addDaysIso(walkInDate, n));
                    setWalkAmountInr(String(Math.round((selectedWalkApt.nightlyRatePaise * n) / 100)));
                  }}
                  style={styles.tabPill}
                >
                  <Text style={styles.tabText}>{n}N</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Stepper label="Adults" value={walkAdults} min={1} max={10} onChange={setWalkAdults} />
            <InputField
              label="Custom Total Amount (INR)"
              value={walkAmountInr}
              onChangeText={setWalkAmountInr}
              keyboardType="number-pad"
            />
            <View style={styles.tabs}>
              {(['UPI', 'Card', 'Offline'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setWalkMethod(m)}
                  style={[styles.tabPill, walkMethod === m && styles.tabPillActive]}
                >
                  <Text style={[styles.tabText, walkMethod === m && styles.tabTextActive]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <InputField
              label="Owner Notes (optional)"
              placeholder="e.g., Corporate guest, invoice requested"
              value={walkNotes}
              onChangeText={setWalkNotes}
              error={walkError}
            />
            <Button
              title="Create Custom Booking"
              variant="gold"
              onPress={() => {
                if (!walkGuest.trim() || !walkPhone.trim()) {
                  setWalkError('Guest name and phone are required.');
                  return;
                }
                if (!isValidIsoDateRange(walkInDate, walkOutDate)) {
                  setWalkError('Enter valid YYYY-MM-DD dates with Check-out after Check-in.');
                  return;
                }
                setWalkError(undefined);
                const created = createOfflineWalkInBooking({
                  apartmentId: selectedWalkApt.id,
                  unitId: walkUnitId,
                  guestName: walkGuest.trim(),
                  guestPhone: walkPhone.trim(),
                  guestEmail: walkEmail.trim(),
                  checkInDate: walkInDate.trim(),
                  checkOutDate: walkOutDate.trim(),
                  adults: walkAdults,
                  grossAmountPaise: Math.max(500, Number(walkAmountInr) || 6000) * 100,
                  hostNotes: walkNotes,
                  method: walkMethod,
                });
                setNotice(`Created custom booking ${created.reference} for ${created.guestName}.`);
                setShowWalkIn(false);
              }}
            />
          </Card>
        ) : null}

        <InputField
          placeholder="Search guest name, ref (RV-2026...), or listing"
          value={query}
          onChangeText={setQuery}
        />

        <View style={styles.tabs}>
          {(
            [
              ['all', 'All'],
              ['requests', 'Requests'],
              ['upcoming', 'Arrivals'],
              ['in_house', 'In-House'],
              ['past', 'Past'],
            ] as [HostFilter, string][]
          ).map(([key, label]) => (
            <TouchableOpacity
              key={key}
              onPress={() => setFilter(key)}
              style={[styles.tabPill, filter === key && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, filter === key && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No matching reservations"
            message="Switch tabs or clear your search filter."
          />
        ) : (
          filtered.map((b) => {
            const meta = getBookingStatusMeta(b.status);
            return (
              <Card
                key={b.id}
                onPress={() =>
                  router.push({ pathname: '/(host)/booking/[id]', params: { id: b.id } })
                }
                style={styles.card}
              >
                <View style={styles.topRow}>
                  <Text style={styles.ref}>
                    {b.reference} {b.isOfflineWalkIn ? '• WALK-IN' : ''}
                  </Text>
                  <Badge label={meta.label} bg={meta.bg} fg={meta.fg} />
                </View>
                <Text style={styles.guest}>{b.guestName}</Text>
                <Text style={styles.apt}>{b.apartmentTitle}</Text>
                <Text style={styles.kycLine}>
                  {b.guestKyc?.status === 'verified'
                    ? `✓ ${b.guestKyc.idType} KYC (${b.guestKyc.idNumberMasked})`
                    : '✓ KYC & Selfie Verified'}{' '}
                  • {b.guestCity || 'Bengaluru'}
                </Text>
                <View style={styles.bottomRow}>
                  <Text style={styles.meta}>
                    {formatShortDate(b.checkInDate)} → {formatShortDate(b.checkOutDate)} •{' '}
                    {b.unitCode || 'Assign Unit'}
                  </Text>
                  <Text style={styles.amount}>{formatInrFromPaise(b.grossAmountPaise)}</Text>
                </View>
                <View style={styles.quickActionRow}>
                  {b.status === 'awaiting_host_approval' ? (
                    <Button
                      title="Accept"
                      size="sm"
                      variant="gold"
                      onPress={() => {
                        void confirmAction({
                          title: 'Accept Booking Request',
                          message: `Approve ${b.guestName}'s request for ${b.apartmentTitle}?`,
                          confirmText: 'Accept',
                          tone: 'primary',
                          onConfirm: () => {
                            respondToBookingRequest(b.id, 'accept');
                            setNotice(`Approved ${b.reference} for ${b.guestName}.`);
                          },
                        });
                      }}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  <Button
                    title="Message Guest"
                    size="sm"
                    variant="outline"
                    icon="chatbubble-outline"
                    onPress={async () => {
                      const cid = await startConversationForBooking(b.id);
                      router.push({ pathname: '/(host)/chat/[id]', params: { id: cid } });
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Edit / Ops"
                    size="sm"
                    variant="outline"
                    onPress={() =>
                      router.push({ pathname: '/(host)/booking/[id]', params: { id: b.id } })
                    }
                    style={{ flex: 1 }}
                  />
                </View>
              </Card>
            );
          })
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 10 },
  walkInCard: { marginBottom: 6, backgroundColor: BrandColors.warmGoldSoft },
  walkTitle: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 4 },
  walkSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginBottom: 6 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  tabPillActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  tabText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  tabTextActive: { color: BrandColors.white },
  card: { padding: Spacing.md, gap: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { ...Typography.caption, color: SemanticColors.textMuted, fontWeight: '700' },
  guest: { ...Typography.h3, color: BrandColors.deepNavy },
  apt: { ...Typography.body, color: SemanticColors.textSecondary },
  kycLine: { ...Typography.caption, color: SemanticColors.success, fontWeight: '700', marginTop: 2 },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  meta: { ...Typography.caption, color: SemanticColors.textSecondary },
  amount: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  quickActionRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
});
