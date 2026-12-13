import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Switch, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StayDateRangePicker } from '../../../src/components/StayDateRangePicker';
import { SupportContactCard } from '../../../src/components/SupportContactCard';
import { IdentityProofCard } from '../../../src/components/IdentityProofCard';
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
import { getStayScheduleInfo, resolveBookingAccessDetails } from '../../../src/utils/checkIn';
import { getChatPrivacyState } from '../../../src/utils/chatPrivacy';
import {
  formatDateTime,
  formatFullDate,
  formatInrFromPaise,
  getBookingStatusMeta,
  getSettlementStatusMeta,
  isValidIsoDateRange,
} from '../../../src/utils/format';
import { getPropertyBookingCountForGuest, PRO_GUEST_REQUIRED_BOOKINGS } from '../../../src/utils/loyalty';

export default function HostBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    bookings,
    apartments,
    reviews,
    respondToBookingRequest,
    assignUnitToBooking,
    updateBookingRoomKey,
    shareRoomKeyWithGuest,
    toggleBookingAutoLifecycle,
    updateHostBookingDetails,
    verifyCheckIn,
    verifyCheckOut,
    markNoShow,
    advanceSettlementClock8h,
    issueHostRefund,
    startConversationForBooking,
    sendHostReachOut,
    confirmAction,
  } = useAppState();
  const [notice, setNotice] = useState<string | undefined>();

  const booking = bookings.find((b) => b.id === id);
  const apt = apartments.find((a) => a.id === booking?.apartmentId);

  const [showGuestVerify, setShowGuestVerify] = useState(
    booking?.status === 'awaiting_host_approval'
  );
  const [editingGuest, setEditingGuest] = useState(false);
  const [gName, setGName] = useState(booking?.guestName || '');
  const [gPhone, setGPhone] = useState(booking?.guestPhone || '');
  const [gEmail, setGEmail] = useState(booking?.guestEmail || '');
  const [gIn, setGIn] = useState(booking?.checkInDate || '');
  const [gOut, setGOut] = useState(booking?.checkOutDate || '');
  const [gAdults, setGAdults] = useState(booking?.adults || 1);
  const [gReq, setGReq] = useState(booking?.specialRequests || '');
  const [gHostNotes, setGHostNotes] = useState(booking?.hostNotes || '');
  const [gAmountInr, setGAmountInr] = useState(
    String(Math.round((booking?.grossAmountPaise || 0) / 100))
  );
  const [editError, setEditError] = useState<string | undefined>();

  const [customReachMsg, setCustomReachMsg] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState(
    booking && apt ? resolveBookingAccessDetails(booking, apt).roomAccessCode : ''
  );
  const [refundInrInput, setRefundInrInput] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [cancelWithRefund, setCancelWithRefund] = useState(true);
  const [refundBusy, setRefundBusy] = useState(false);

  useEffect(() => {
    if (booking) {
      const remPaise = Math.max(0, booking.grossAmountPaise - (booking.refundAmountPaise || 0));
      setRefundInrInput(String(Math.round(remPaise / 100)));
    }
  }, [booking?.id, booking?.grossAmountPaise, booking?.refundAmountPaise]);

  useEffect(() => {
    if (booking) {
      setGName(booking.guestName);
      setGPhone(booking.guestPhone);
      setGEmail(booking.guestEmail);
      setGIn(booking.checkInDate);
      setGOut(booking.checkOutDate);
      setGAdults(booking.adults);
      setGReq(booking.specialRequests || '');
      setGHostNotes(booking.hostNotes || '');
      setGAmountInr(String(Math.round(booking.grossAmountPaise / 100)));
      if (apt) {
        setRoomCodeInput(resolveBookingAccessDetails(booking, apt).roomAccessCode);
      }
    }
  }, [booking?.id, booking?.roomAccessCode, booking?.unitId]);

  if (!booking || !apt) {
    return (
      <ScreenWrapper>
        <AppHeader title="Reservation" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>Booking not found.</Text>
      </ScreenWrapper>
    );
  }

  const bMeta = getBookingStatusMeta(booking.status);
  const sMeta = getSettlementStatusMeta(booking.settlementStatus);
  const access = resolveBookingAccessDetails(booking, apt);
  const staySchedule = getStayScheduleInfo(booking, apt);
  const chatPrivacy = getChatPrivacyState(booking);
  const displayGuestPhone =
    chatPrivacy.canViewPhone || booking.isOfflineWalkIn
      ? booking.guestPhone
      : chatPrivacy.phase === 'post_checkout' || chatPrivacy.phase === 'closed'
      ? 'Phone removed after check-out'
      : 'Phone unlocks at check-in';

  const guestHistory = bookings.filter((b) => b.guestId === booking.guestId);
  const guestCompleted = guestHistory.filter((b) =>
    ['checked_out', 'completed'].includes(b.status)
  ).length;
  const guestNoShows = guestHistory.filter((b) => b.status === 'no_show').length;
  const guestCancelled = guestHistory.filter((b) => b.status === 'cancelled_by_guest').length;
  const guestReviewsWritten = reviews.filter(
    (r) => (r.guestId === booking.guestId || r.guestName === booking.guestName) && !r.hiddenByAdmin
  ).length;
  const guestKyc = booking.guestKyc || {
    idType: 'Aadhaar' as const,
    idNumberMasked: 'XXXX-XXXX-7732',
    documentFileName: 'Aadhaar_Front_Back.pdf',
    selfieVerified: true,
    status: 'verified' as const,
  };
  const guestInitials = booking.guestName
    .split(' ')
    .filter(Boolean)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSaveGuestEdits = () => {
    if (!gName.trim() || !gPhone.trim()) {
      setEditError('Guest name and phone are required.');
      return;
    }
    if (!isValidIsoDateRange(gIn, gOut)) {
      setEditError('Check-out must be after Check-in (YYYY-MM-DD).');
      return;
    }
    setEditError(undefined);
    updateHostBookingDetails(booking.id, {
      guestName: gName.trim(),
      guestPhone: gPhone.trim(),
      guestEmail: gEmail.trim() || booking.guestEmail,
      checkInDate: gIn.trim(),
      checkOutDate: gOut.trim(),
      adults: gAdults,
      specialRequests: gReq.trim() || undefined,
      hostNotes: gHostNotes.trim() || undefined,
      grossAmountPaise: Math.max(500, Number(gAmountInr) || Math.round(booking.grossAmountPaise / 100)) * 100,
    });
    setEditingGuest(false);
    setNotice('Updated custom guest & stay details.');
  };

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="OWNER STAY OPS" note="Custom guest edits, reach-out & Admin Escrow +8h" />
      <AppHeader
        title={booking.reference}
        subtitle={`${booking.guestName} • ${booking.apartmentTitle}`}
        onBack={() => router.back()}
        rightAction={
          <Button
            title={editingGuest ? 'Close' : 'Edit Guest'}
            size="sm"
            variant="outline"
            onPress={() => setEditingGuest((v) => !v)}
          />
        }
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card>
          <View style={styles.badges}>
            <Badge label={bMeta.label} bg={bMeta.bg} fg={bMeta.fg} />
            <Badge label={`Escrow: ${sMeta.label}`} bg={sMeta.bg} fg={sMeta.fg} />
          </View>
          <Text style={styles.guestName}>{booking.guestName}</Text>
          <Text style={styles.meta}>
            {booking.guestEmail} • {displayGuestPhone}
          </Text>
          <Text style={styles.meta}>
            {formatFullDate(booking.checkInDate)} → {formatFullDate(booking.checkOutDate)} ({booking.nights}{' '}
            nights) • {booking.adults} adult(s)
          </Text>
          {booking.specialRequests ? (
            <Text style={styles.reqNote}>Guest Note: “{booking.specialRequests}”</Text>
          ) : null}
          {booking.hostNotes ? (
            <Text style={styles.hostNote}>Host Internal Note: {booking.hostNotes}</Text>
          ) : null}

          <Divider />
          <View style={styles.finRow}>
            <Text style={styles.finLabel}>1. Guest Paid (Held in Admin Escrow)</Text>
            <Text style={styles.finVal}>{formatInrFromPaise(booking.grossAmountPaise)}</Text>
          </View>
          <View style={styles.finRow}>
            <Text style={styles.finLabel}>2. Platform Commission Fee</Text>
            <Text style={styles.finVal}>-{formatInrFromPaise(booking.commissionPaise)}</Text>
          </View>
          {(booking.refundAmountPaise || 0) > 0 ? (
            <View style={styles.finRow}>
              <Text style={[styles.finLabel, { color: SemanticColors.info }]}>
                Guest Refund Processed
              </Text>
              <Text style={[styles.finVal, { color: SemanticColors.info }]}>
                -{formatInrFromPaise(booking.refundAmountPaise)}
              </Text>
            </View>
          ) : null}
          <View style={styles.finRow}>
            <Text style={styles.finNetLabel}>3. Owner Receives (After 8h)</Text>
            <Text style={styles.finNetVal}>{formatInrFromPaise(booking.hostPayablePaise)}</Text>
          </View>
        </Card>

        {editingGuest ? (
          <Card style={styles.editCard}>
            <Text style={styles.sectionTitle}>Edit Custom Guest & Stay Details</Text>
            <InputField label="Guest Name" value={gName} onChangeText={setGName} />
            <View style={styles.btnRow}>
              <View style={{ flex: 1 }}>
                <InputField label="Phone" value={gPhone} onChangeText={setGPhone} />
              </View>
              <View style={{ flex: 1 }}>
                <InputField label="Email" value={gEmail} onChangeText={setGEmail} autoCapitalize="none" />
              </View>
            </View>
            <StayDateRangePicker
              label="Stay Dates (Tap to Edit)"
              checkInDate={gIn}
              checkOutDate={gOut}
              apartment={apt}
              allowBlockedDates
              onChangeRange={(nextIn, nextOut) => {
                setGIn(nextIn);
                setGOut(nextOut);
              }}
            />
            <Stepper label="Adults" value={gAdults} min={1} max={12} onChange={setGAdults} />
            <InputField
              label="Custom Total Amount (INR)"
              value={gAmountInr}
              onChangeText={setGAmountInr}
              keyboardType="number-pad"
            />
            <InputField
              label="Guest Special Request"
              value={gReq}
              onChangeText={setGReq}
              placeholder="e.g., Early check-in at 12 PM"
            />
            <InputField
              label="Internal Owner Note"
              value={gHostNotes}
              onChangeText={setGHostNotes}
              placeholder="e.g., VIP repeat guest, extra towels requested"
              error={editError}
            />
            <Button title="Save Custom Edits" variant="gold" onPress={handleSaveGuestEdits} />
          </Card>
        ) : null}

        <Card style={styles.verifyGuestCard}>
          <TouchableOpacity
            onPress={() => setShowGuestVerify((v) => !v)}
            style={styles.verifyGuestHeader}
          >
            <View style={styles.guestAvatar}>
              <Text style={styles.guestAvatarText}>{guestInitials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.verifyTitleRow}>
                <Text style={styles.sectionTitle}>Guest Verification & Profile</Text>
                {getPropertyBookingCountForGuest(bookings, booking.guestId, booking.guestEmail, booking.apartmentId) >= PRO_GUEST_REQUIRED_BOOKINGS ? (
                  <Badge
                    label="PRO GUEST (3+ Stays)"
                    icon="sparkles"
                    bg={BrandColors.warmGoldSoft}
                    fg={BrandColors.warmGoldDark}
                  />
                ) : null}
                <Badge
                  label={guestKyc.status === 'verified' ? 'KYC Verified' : 'KYC Pending'}
                  icon="shield-checkmark-outline"
                  bg={guestKyc.status === 'verified' ? SemanticColors.successSoft : SemanticColors.warningSoft}
                  fg={guestKyc.status === 'verified' ? SemanticColors.success : SemanticColors.warning}
                />
              </View>
              <Text style={styles.meta}>
                {booking.guestCity || 'Bengaluru'} • {guestKyc.idType} ({guestKyc.idNumberMasked}) •{' '}
                {guestCompleted} completed stay(s)
              </Text>
            </View>
            <Ionicons
              name={showGuestVerify ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={BrandColors.deepNavy}
            />
          </TouchableOpacity>

          {showGuestVerify ? (
            <View style={styles.verifyBody}>
              <Divider />
              <IdentityProofCard
                title="Guest Identity Proof"
                subtitle={`${booking.guestName} • Verified for this booking`}
                personName={booking.guestName}
                avatarUrl={booking.guestAvatarUrl}
                kyc={guestKyc}
                compact
              />
              <View style={styles.verifyGrid}>
                <View style={styles.verifyPill}>
                  <Ionicons name="checkmark-circle" size={14} color={SemanticColors.success} />
                  <Text style={styles.verifyPillText}>
                    {guestKyc.idType}: {guestKyc.idNumberMasked}
                  </Text>
                </View>
                <View style={styles.verifyPill}>
                  <Ionicons name="person-circle-outline" size={14} color={SemanticColors.success} />
                  <Text style={styles.verifyPillText}>
                    {guestKyc.selfieVerified ? 'Selfie Match Verified' : 'Selfie Pending'}
                  </Text>
                </View>
                <View style={styles.verifyPill}>
                  <Ionicons name="mail-outline" size={14} color={BrandColors.deepNavy} />
                  <Text style={styles.verifyPillText}>Email Verified</Text>
                </View>
                <View style={styles.verifyPill}>
                  <Ionicons name="document-text-outline" size={14} color={BrandColors.deepNavy} />
                  <Text style={styles.verifyPillText}>
                    {guestKyc.documentFileName || 'ID Document On File'}
                  </Text>
                </View>
              </View>

              <View style={styles.verifyStatsBox}>
                <View style={styles.verifyStatItem}>
                  <Text style={styles.verifyStatVal}>{guestHistory.length}</Text>
                  <Text style={styles.verifyStatLabel}>Total Bookings</Text>
                </View>
                <View style={styles.verifyStatItem}>
                  <Text style={styles.verifyStatVal}>{guestCompleted}</Text>
                  <Text style={styles.verifyStatLabel}>Completed</Text>
                </View>
                <View style={styles.verifyStatItem}>
                  <Text style={styles.verifyStatVal}>{guestReviewsWritten}</Text>
                  <Text style={styles.verifyStatLabel}>Reviews</Text>
                </View>
                <View style={styles.verifyStatItem}>
                  <Text style={[styles.verifyStatVal, guestNoShows > 0 && { color: SemanticColors.danger }]}>
                    {guestNoShows}/{guestCancelled}
                  </Text>
                  <Text style={styles.verifyStatLabel}>No-Show/Cancel</Text>
                </View>
              </View>

              <View style={styles.verifyRowLine}>
                <Text style={styles.verifyKey}>Guest Name</Text>
                <Text style={styles.verifyVal}>{booking.guestName}</Text>
              </View>
              <View style={styles.verifyRowLine}>
                <Text style={styles.verifyKey}>Home City</Text>
                <Text style={styles.verifyVal}>{booking.guestCity || 'Bengaluru'}</Text>
              </View>
              <View style={styles.verifyRowLine}>
                <Text style={styles.verifyKey}>Email Address</Text>
                <Text style={styles.verifyVal}>{booking.guestEmail}</Text>
              </View>
              <View style={styles.verifyRowLine}>
                <Text style={styles.verifyKey}>Phone Number (Airbnb Privacy)</Text>
                <Text style={styles.verifyVal}>{displayGuestPhone}</Text>
              </View>
              <View style={styles.verifyRowLine}>
                <Text style={styles.verifyKey}>Party Size</Text>
                <Text style={styles.verifyVal}>
                  {booking.adults} adult(s){booking.children > 0 ? `, ${booking.children} child(ren)` : ''}
                </Text>
              </View>
              <View style={styles.verifyRowLine}>
                <Text style={styles.verifyKey}>Policy & Mode</Text>
                <Text style={styles.verifyVal}>
                  {booking.bookingMode === 'instant' ? 'Instant Book' : 'Request to Book'} • {booking.cancellationPolicySnapshot}
                </Text>
              </View>
              {booking.specialRequests ? (
                <Text style={styles.reqNote}>Guest Request: “{booking.specialRequests}”</Text>
              ) : null}
            </View>
          ) : null}
        </Card>

        {booking.status === 'awaiting_host_approval' ? (
          <Card style={styles.reqCard}>
            <Text style={styles.sectionTitle}>Pending Request to Book</Text>
            <Text style={styles.meta}>
              Review the verified Guest KYC & stay history above before accepting. Accepting notifies the guest and opens their payment window.
            </Text>
            <View style={styles.btnRow}>
              <Button
                title="Decline"
                variant="danger"
                onPress={() => {
                  void confirmAction({
                    title: 'Decline Booking Request',
                    message: `Decline ${booking.guestName}'s request and release these dates back to calendar?`,
                    confirmText: 'Decline Request',
                    tone: 'danger',
                    onConfirm: () => {
                      respondToBookingRequest(booking.id, 'decline');
                      setNotice('Booking request declined and inventory released.');
                    },
                  });
                }}
                style={{ flex: 1 }}
              />
              <Button
                title="Accept Request"
                variant="gold"
                onPress={() => {
                  void confirmAction({
                    title: 'Accept Booking Request',
                    message: `Approve ${booking.guestName}'s stay and notify them to complete payment?`,
                    confirmText: 'Accept Request',
                    tone: 'primary',
                    onConfirm: () => {
                      respondToBookingRequest(booking.id, 'accept');
                      setNotice('Request accepted — guest notified to complete payment.');
                    },
                  });
                }}
                style={{ flex: 1 }}
              />
            </View>
            <Button
              title="Message Guest Before Deciding"
              variant="outline"
              size="sm"
              icon="chatbubble-outline"
              onPress={async () => {
                const cid = await startConversationForBooking(booking.id);
                router.push({ pathname: '/(host)/chat/[id]', params: { id: cid } });
              }}
            />
          </Card>
        ) : null}

        <Card>
          <Text style={styles.sectionTitle}>Assign Physical Apartment Unit</Text>
          <View style={styles.unitPills}>
            {apt.units.map((u) => {
              const selected = booking.unitId === u.id;
              return (
                <TouchableOpacity
                  key={u.id}
                  onPress={() => {
                    assignUnitToBooking(booking.id, u.id);
                    setNotice(`Assigned physical unit ${u.unitCode}.`);
                  }}
                  style={[styles.unitChip, selected && styles.unitChipActive]}
                >
                  <Text style={[styles.unitText, selected && styles.unitTextActive]}>
                    {u.unitCode}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <Card style={styles.keyCard}>
          <View style={styles.keyHeaderRow}>
            <Text style={styles.sectionTitle}>Room Key Password & Wi-Fi Sharing</Text>
            <Badge
              label={access.isUnlocked ? 'Guest Can View' : 'Locked'}
              bg={access.isUnlocked ? SemanticColors.successSoft : SemanticColors.warningSoft}
              fg={access.isUnlocked ? SemanticColors.success : SemanticColors.warning}
            />
          </View>
          <Text style={styles.meta}>
            Method: {access.accessMethod} • Unit: {booking.unitCode || 'Assign unit above'}
          </Text>
          <View style={styles.wifiBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.wifiBoxLabel}>
                {access.hasUnitOverride
                  ? `Unit-Custom Wi-Fi (${booking.unitCode || 'Assigned Unit'})`
                  : 'Listing Wi-Fi Shared with Key Guide'}
              </Text>
              <Text style={styles.wifiBoxValue}>
                {access.wifiName}  |  Password: {access.wifiPassword}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push('/(host)/units')}
              style={styles.editWifiBtn}
            >
              <Text style={styles.editWifiText}>Edit Unit</Text>
            </TouchableOpacity>
          </View>
          <InputField
            label="Unique Room Door Password / Key Code"
            value={roomCodeInput}
            onChangeText={setRoomCodeInput}
            placeholder="e.g., 4829# or Lockbox 7712"
          />
          <View style={styles.btnRow}>
            <Button
              title="New PIN"
              variant="outline"
              size="sm"
              onPress={() => {
                updateBookingRoomKey(booking.id, { regenerate: true });
                setNotice('Generated a new unique room door PIN.');
              }}
              style={{ flex: 1 }}
            />
            <Button
              title="Save PIN"
              variant="outline"
              size="sm"
              onPress={() => {
                updateBookingRoomKey(booking.id, { roomAccessCode: roomCodeInput });
                setNotice('Saved room door password for this booking.');
              }}
              style={{ flex: 1 }}
            />
            <Button
              title={access.isUnlocked ? 'Lock Key' : 'Unlock Key'}
              variant="outline"
              size="sm"
              onPress={() => {
                updateBookingRoomKey(booking.id, {
                  keyShareStatus: access.isUnlocked ? 'locked' : 'unlocked',
                });
                setNotice(
                  access.isUnlocked
                    ? 'Room key temporarily locked for guest.'
                    : 'Room key & Wi-Fi unlocked for guest.'
                );
              }}
              style={{ flex: 1 }}
            />
          </View>
          <Button
            title="Share Room Key & Wi-Fi Password to Guest"
            variant="gold"
            icon="key-outline"
            onPress={() => {
              shareRoomKeyWithGuest(booking.id);
              setNotice(`Unlocked & sent door code + Wi-Fi password to ${booking.guestName}.`);
            }}
          />
        </Card>

        <Card style={styles.reachCard}>
          <Text style={styles.sectionTitle}>Flexible Guest Reach-Out & Reminders</Text>
          <Text style={styles.meta}>
            Send instant messages or arrival/checkout reminders straight to {booking.guestName}:
          </Text>
          <View style={styles.quickReachChips}>
            <TouchableOpacity
              onPress={() => {
                shareRoomKeyWithGuest(booking.id);
                setNotice('Sent Check-In Guide (Room Code + Wi-Fi Password) via chat & guest alert.');
              }}
              style={styles.reachPillGold}
            >
              <Text style={styles.reachPillText}>Send Key & Wi-Fi Guide</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                sendHostReachOut(
                  booking.id,
                  `Arrival Reminder • ${booking.reference}`,
                  `Reminder: Looking forward to welcoming you on ${formatFullDate(booking.checkInDate)} after ${apt.checkInTime}. Reply anytime with your arrival ETA!`,
                  true
                );
                setNotice('Sent arrival reminder to guest.');
              }}
              style={styles.reachPill}
            >
              <Text style={styles.reachPillText}>Arrival Reminder</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                sendHostReachOut(
                  booking.id,
                  `Check-Out Reminder • ${booking.reference}`,
                  `Friendly reminder: Check-out is at ${apt.checkOutTime} on ${formatFullDate(booking.checkOutDate)}. Let us know if you need luggage storage!`,
                  true
                );
                setNotice('Sent check-out reminder to guest.');
              }}
              style={styles.reachPill}
            >
              <Text style={styles.reachPillText}>Checkout Reminder</Text>
            </TouchableOpacity>
          </View>
          <InputField
            label="Custom Reach-Out Note"
            placeholder={`Write a custom update or offer for ${booking.guestName}...`}
            value={customReachMsg}
            onChangeText={setCustomReachMsg}
            multiline
          />
          <View style={styles.btnRow}>
            <Button
              title="Send Custom Alert + Chat"
              variant="gold"
              size="sm"
              onPress={() => {
                if (!customReachMsg.trim()) return;
                sendHostReachOut(
                  booking.id,
                  `Message from ${booking.hostName} • ${booking.reference}`,
                  customReachMsg,
                  true
                );
                setCustomReachMsg('');
                setNotice(`Sent custom message & notification to ${booking.guestName}.`);
              }}
              style={{ flex: 1 }}
            />
            <Button
              title="Open Chat"
              variant="outline"
              size="sm"
              icon="chatbubble-outline"
              onPress={async () => {
                const cid = await startConversationForBooking(booking.id);
                router.push({ pathname: '/(host)/chat/[id]', params: { id: cid } });
              }}
            />
          </View>
        </Card>

        <Card style={styles.opsCard}>
          <Text style={styles.sectionTitle}>Auto Check-In / Out & 8h Escrow Release</Text>
          <View style={styles.autoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.autoLabel}>Airbnb-Style Auto Check-In & Check-Out</Text>
              <Text style={styles.meta}>
                Auto In {apt.checkInTime} ({booking.checkInDate}) • Auto Out {apt.checkOutTime} (
                {booking.checkOutDate})
              </Text>
            </View>
            <Switch
              value={staySchedule.autoEnabled}
              onValueChange={() => toggleBookingAutoLifecycle(booking.id)}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
          <Text style={styles.meta}>
            Check-in:{' '}
            {booking.checkInVerifiedAt
              ? `${formatDateTime(booking.checkInVerifiedAt)}${
                  staySchedule.checkInSourceLabel ? ` (${staySchedule.checkInSourceLabel})` : ''
                }`
              : staySchedule.autoEnabled
              ? `Scheduled auto at ${apt.checkInTime} on ${booking.checkInDate}`
              : 'Waiting Owner verification'}
          </Text>
          <Text style={styles.meta}>
            Check-out:{' '}
            {booking.checkOutVerifiedAt
              ? `${formatDateTime(booking.checkOutVerifiedAt)}${
                  staySchedule.checkOutSourceLabel ? ` (${staySchedule.checkOutSourceLabel})` : ''
                }`
              : staySchedule.autoEnabled
              ? `Scheduled auto at ${apt.checkOutTime} on ${booking.checkOutDate}`
              : 'Waiting Owner verification'}
          </Text>
          {booking.settlementEligibleAt ? (
            <Text style={styles.eligibleText}>
              8h Settlement Eligible: {formatDateTime(booking.settlementEligibleAt)}
            </Text>
          ) : null}

          <View style={styles.opsBtns}>
            {booking.status === 'confirmed' ? (
              <>
                <Button
                  title="Verify Guest Arrival (Check-In)"
                  variant="primary"
                  onPress={() => {
                    void confirmAction({
                      title: 'Confirm Guest Check-In',
                      message: `Mark ${booking.guestName} as checked in now?`,
                      confirmText: 'Verify Check-In',
                      tone: 'primary',
                      onConfirm: () => {
                        verifyCheckIn(booking.id);
                        setNotice('Guest check-in timestamp verified.');
                      },
                    });
                  }}
                />
                <Button
                  title="Mark No-Show"
                  variant="outline"
                  onPress={() => {
                    void confirmAction({
                      title: 'Mark Guest No-Show',
                      message: `Mark ${booking.guestName} (${booking.reference}) as a No-Show and release inventory? This cannot be undone.`,
                      confirmText: 'Mark No-Show',
                      tone: 'danger',
                      onConfirm: () => {
                        markNoShow(booking.id);
                        setNotice('Booking marked as No-Show.');
                      },
                    });
                  }}
                />
              </>
            ) : null}

            {booking.status === 'checked_in' ? (
              <Button
                title="Verify Departure (Check-Out & Start 8h Timer)"
                variant="gold"
                onPress={() => {
                  void confirmAction({
                    title: 'Confirm Guest Check-Out',
                    message: `Verify ${booking.guestName}'s departure and start the 8-hour payout release window?`,
                    confirmText: 'Verify Check-Out',
                    tone: 'warning',
                    onConfirm: () => {
                      verifyCheckOut(booking.id);
                      setNotice('Check-out verified! 8-hour escrow countdown started.');
                    },
                  });
                }}
              />
            ) : null}

            {['captured', 'partially_refunded'].includes(booking.paymentStatus) &&
            booking.settlementStatus !== 'settled' &&
            booking.hostPayablePaise > 0 ? (
              <Button
                title={
                  booking.status === 'checked_out'
                    ? `Release Payout (+8h) • ${formatInrFromPaise(booking.hostPayablePaise)}`
                    : `Complete Checkout + 8h Settlement • ${formatInrFromPaise(booking.hostPayablePaise)}`
                }
                variant="gold"
                onPress={() => {
                  void confirmAction({
                    title: 'Complete Escrow Settlement',
                    message: `Release ${formatInrFromPaise(booking.hostPayablePaise)} (after ₹${Math.round(booking.commissionPaise / 100)} platform fee) to your payout bank?`,
                    confirmText: 'Release Payout',
                    tone: 'primary',
                    onConfirm: () => {
                      advanceSettlementClock8h(booking.id);
                      setNotice(
                        `Escrow released! Credited ${formatInrFromPaise(booking.hostPayablePaise)} (Gross ${formatInrFromPaise(booking.grossAmountPaise)} − Commission ${formatInrFromPaise(booking.commissionPaise)}) to Host Account.`
                      );
                    },
                  });
                }}
              />
            ) : null}

            {booking.settlementStatus === 'settled' ? (
              <Button
                title="View Settled Payout in Earnings"
                variant="outline"
                onPress={() => router.push('/(host)/earnings')}
              />
            ) : null}
          </View>
        </Card>

        {['captured', 'partially_refunded'].includes(booking.paymentStatus) &&
        booking.settlementStatus !== 'settled' &&
        booking.grossAmountPaise - (booking.refundAmountPaise || 0) >= 100 ? (
          <Card style={styles.refundCard}>
            <Text style={styles.sectionTitle}>Issue Guest Refund (Admin Escrow)</Text>
            <Text style={styles.meta}>
              Refundable escrow balance:{' '}
              {formatInrFromPaise(
                Math.max(0, booking.grossAmountPaise - (booking.refundAmountPaise || 0))
              )}{' '}
              • Funds return directly from Bistro &amp; Bed Escrow to guest.
            </Text>
            <View style={styles.quickReachChips}>
              <TouchableOpacity
                onPress={() =>
                  setRefundInrInput(
                    String(
                      Math.round(
                        Math.max(0, booking.grossAmountPaise - (booking.refundAmountPaise || 0)) /
                          100
                      )
                    )
                  )
                }
                style={styles.reachPillGold}
              >
                <Text style={styles.reachPillText}>100% Full Refund</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  setRefundInrInput(
                    String(
                      Math.max(
                        1,
                        Math.round(
                          Math.max(
                            0,
                            booking.grossAmountPaise - (booking.refundAmountPaise || 0)
                          ) / 200
                        )
                      )
                    )
                  )
                }
                style={styles.reachPill}
              >
                <Text style={styles.reachPillText}>50% Partial Refund</Text>
              </TouchableOpacity>
            </View>
            <InputField
              label="Refund Amount (INR)"
              value={refundInrInput}
              onChangeText={setRefundInrInput}
              keyboardType="number-pad"
            />
            <InputField
              label="Refund Reason"
              placeholder="e.g., Early check-out goodwill or maintenance credit"
              value={refundReason}
              onChangeText={setRefundReason}
            />
            {['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(booking.status) ? (
              <View style={styles.autoRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.autoLabel}>Cancel Stay &amp; Release Calendar Dates</Text>
                  <Text style={styles.meta}>
                    Turn off to grant a partial refund while keeping booking active.
                  </Text>
                </View>
                <Switch
                  value={cancelWithRefund}
                  onValueChange={setCancelWithRefund}
                  trackColor={{ false: '#CBD5E1', true: SemanticColors.danger }}
                  thumbColor={BrandColors.deepNavy}
                />
              </View>
            ) : null}
            <Button
              title={`Refund Guest ${formatInrFromPaise(
                Math.max(0, Math.round(Number(refundInrInput) || 0) * 100)
              )}`}
              variant="danger"
              loading={refundBusy}
              onPress={() => {
                const maxRemPaise = Math.max(
                  0,
                  booking.grossAmountPaise - (booking.refundAmountPaise || 0)
                );
                const reqPaise = Math.min(
                  maxRemPaise,
                  Math.max(0, Math.round((Number(refundInrInput) || 0) * 100))
                );
                if (reqPaise < 100) {
                  setNotice('Enter a valid refund amount of at least ₹1.');
                  return;
                }
                if (refundReason.trim().length < 3) {
                  setNotice('Enter a short refund reason for audit & guest notification.');
                  return;
                }
                void confirmAction({
                  title: 'Confirm Owner Refund',
                  message: `Refund ${formatInrFromPaise(reqPaise)} to ${booking.guestName}${
                    cancelWithRefund &&
                    ['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(
                      booking.status
                    )
                      ? ' and cancel stay'
                      : ''
                  }?`,
                  confirmText: 'Issue Refund',
                  tone: 'danger',
                  onConfirm: async () => {
                    setRefundBusy(true);
                    try {
                      const ok = await issueHostRefund({
                        bookingId: booking.id,
                        refundAmountPaise: reqPaise,
                        cancelBooking: cancelWithRefund,
                        reason: refundReason.trim(),
                      });
                      if (ok) {
                        setRefundReason('');
                        setNotice(
                          `Issued ${formatInrFromPaise(reqPaise)} refund for ${booking.reference}.`
                        );
                      }
                    } finally {
                      setRefundBusy(false);
                    }
                  },
                });
              }}
            />
          </Card>
        ) : null}

        <SupportContactCard
          role="host"
          bookingReference={booking.reference}
          title="Host Care, Escrow (+8h) & Refund Support"
          compact
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  guestName: { ...Typography.h2, color: BrandColors.deepNavy },
  meta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 3 },
  reqNote: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    marginTop: 8,
    backgroundColor: BrandColors.ivory,
    padding: 8,
    borderRadius: Radii.sm,
  },
  hostNote: {
    ...Typography.caption,
    color: BrandColors.warmGoldDark,
    marginTop: 6,
    backgroundColor: BrandColors.warmGoldSoft,
    padding: 8,
    borderRadius: Radii.sm,
    fontWeight: '600',
  },
  finRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  finLabel: { ...Typography.body, color: SemanticColors.textSecondary },
  finVal: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  finNetLabel: { ...Typography.h3, color: BrandColors.deepNavy, marginTop: 4 },
  finNetVal: { ...Typography.h2, color: SemanticColors.success, marginTop: 4 },
  editCard: { gap: 6, borderColor: BrandColors.warmGold, backgroundColor: '#FFFDF8' },
  reqCard: { gap: 10, borderColor: BrandColors.warmGold },
  reachCard: { gap: 8 },
  quickReachChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  reachPillGold: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  reachPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.background,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  reachPillText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  sectionTitle: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 4 },
  btnRow: { flexDirection: 'row', gap: 10 },
  unitPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  unitChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  unitText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  unitTextActive: { color: BrandColors.warmGold },
  keyCard: { gap: 8, borderColor: BrandColors.warmGold, backgroundColor: '#FFFDF8' },
  keyHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wifiBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: BrandColors.ivory,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    padding: 10,
  },
  wifiBoxLabel: { ...Typography.micro, color: SemanticColors.textSecondary },
  wifiBoxValue: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginTop: 2 },
  editWifiBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: BrandColors.deepNavy,
    backgroundColor: BrandColors.white,
  },
  editWifiText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  opsCard: { gap: 4 },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 6,
  },
  autoLabel: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  eligibleText: { ...Typography.caption, color: SemanticColors.info, fontWeight: '700', marginTop: 4 },
  opsBtns: { gap: 8, marginTop: 10 },
  refundCard: { gap: 8, borderColor: SemanticColors.dangerSoft, backgroundColor: '#FFF9FA' },
  verifyGuestCard: { gap: 6, borderColor: '#BFDBFE', backgroundColor: '#F8FAFC' },
  verifyGuestHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  guestAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestAvatarText: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 15 },
  verifyTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  verifyBody: { gap: 6 },
  verifyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  verifyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  verifyPillText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  verifyStatsBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.white,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    paddingVertical: 8,
    paddingHorizontal: 6,
    marginVertical: 4,
  },
  verifyStatItem: { flex: 1, alignItems: 'center' },
  verifyStatVal: { fontSize: 14, fontWeight: '800', color: BrandColors.deepNavy },
  verifyStatLabel: { fontSize: 10, color: SemanticColors.textSecondary, marginTop: 1 },
  verifyRowLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  verifyKey: { ...Typography.caption, color: SemanticColors.textSecondary },
  verifyVal: { ...Typography.caption, fontWeight: '700', color: BrandColors.deepNavy, textAlign: 'right', flexShrink: 1 },
});
