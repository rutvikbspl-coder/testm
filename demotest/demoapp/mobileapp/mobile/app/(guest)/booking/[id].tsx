import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StayDateRangePicker } from '../../../src/components/StayDateRangePicker';
import { ReviewFormCard, ReviewPhotosStrip } from '../../../src/components/ReviewWidgets';
import { SupportContactCard } from '../../../src/components/SupportContactCard';
import { IdentityProofCard } from '../../../src/components/IdentityProofCard';
import { pickAndUploadImage } from '../../../src/utils/cloudinary';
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
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import {
  copyToClipboard,
  formatCheckInGuideText,
  getStayScheduleInfo,
  resolveBookingAccessDetails,
} from '../../../src/utils/checkIn';
import {
  formatDateTime,
  formatFullDate,
  formatInrFromPaise,
  getBookingStatusMeta,
  getPaymentStatusMeta,
  isValidIsoDateRange,
} from '../../../src/utils/format';

export default function GuestBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    appMode,
    bookings,
    apartments,
    reviews,
    showToast,
    confirmAction,
    requestGuestBookingChange,
    getCancelRefundPreviewPaise,
    cancelGuestBooking,
    submitGuestReview,
    editGuestReview,
    deleteGuestReview,
    attachGuestBookingPhoto,
    startConversationForBooking,
    verifyCheckIn,
    verifyCheckOut,
  } = useAppState();

  const booking = bookings.find((b) => b.id === id);
  const apt = apartments.find((a) => a.id === booking?.apartmentId);
  const existingReview = reviews.find((r) => r.bookingId === booking?.id);

  const [editingDates, setEditingDates] = useState(false);
  const [newIn, setNewIn] = useState(booking?.checkInDate || '');
  const [newOut, setNewOut] = useState(booking?.checkOutDate || '');
  const [dateError, setDateError] = useState<string | undefined>();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [editingReview, setEditingReview] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();
  const [showSecrets, setShowSecrets] = useState(true);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [uploadingArrivalPhoto, setUploadingArrivalPhoto] = useState(false);

  const handleCopy = async (label: string, value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedLabel(label);
      showToast('Copied to Clipboard', `${label} copied cleanly.`, 'success');
      setTimeout(() => setCopiedLabel((prev) => (prev === label ? null : prev)), 2200);
    } else {
      showToast('Copy Unavailable', `${label}: ${value}`, 'info');
    }
  };

  useEffect(() => {
    if (booking) {
      setNewIn(booking.checkInDate);
      setNewOut(booking.checkOutDate);
      setDateError(undefined);
      setConfirmCancel(false);
    }
  }, [booking?.id]);

  if (!booking || !apt) {
    return (
      <ScreenWrapper>
        <AppHeader title="Booking Details" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>Booking not found.</Text>
      </ScreenWrapper>
    );
  }

  const bMeta = getBookingStatusMeta(booking.status);
  const pMeta = getPaymentStatusMeta(booking.paymentStatus);
  const access = resolveBookingAccessDetails(booking, apt);
  const staySchedule = getStayScheduleInfo(booking, apt);
  const canPayNow = booking.status === 'awaiting_payment';
  const canModifyOrCancel = ['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(
    booking.status
  );
  const canReview =
    ['checked_out', 'completed'].includes(booking.status) && !booking.reviewed;
  const refundPreviewPaise = getCancelRefundPreviewPaise(booking.id);

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="BOOKING DETAIL" note="Interactive status, check-in guide & review" />
      <AppHeader
        title={booking.reference}
        subtitle={booking.apartmentTitle}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card>
          <View style={styles.badges}>
            <Badge label={bMeta.label} bg={bMeta.bg} fg={bMeta.fg} />
            <Badge label={`Payment: ${pMeta.label}`} bg={pMeta.bg} fg={pMeta.fg} />
          </View>
          <TouchableOpacity
            onPress={() =>
              router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } })
            }
          >
            <Text style={styles.aptTitle}>{booking.apartmentTitle} →</Text>
          </TouchableOpacity>
          <Text style={styles.sub}>
            {formatFullDate(booking.checkInDate)} → {formatFullDate(booking.checkOutDate)} ({booking.nights}{' '}
            nights)
          </Text>
          <Text style={styles.sub}>
            Guests: {booking.adults} adults{booking.children > 0 ? `, ${booking.children} children` : ''} • Unit:{' '}
            {booking.unitCode || 'Assigned prior to check-in'}
          </Text>
          <Divider />
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Total Paid / Quoted</Text>
            <Text style={styles.priceVal}>{formatInrFromPaise(booking.grossAmountPaise)}</Text>
          </View>
          {booking.refundAmountPaise > 0 ? (
            <View style={styles.refundBox}>
              <Text style={styles.refundText}>
                Refund ({booking.refundStatus}): {formatInrFromPaise(booking.refundAmountPaise)}
              </Text>
            </View>
          ) : null}
        </Card>

        {canPayNow ? (
          <Button
            title="Complete Payment via Razorpay"
            variant="gold"
            icon="card-outline"
            onPress={() =>
              router.push({ pathname: '/(guest)/payment/[bookingId]', params: { bookingId: booking.id } })
            }
          />
        ) : null}

        {['confirmed', 'checked_in', 'checked_out', 'completed'].includes(booking.status) ? (
          <Card style={styles.simBox}>
            <View style={styles.reviewHeaderRow}>
              <Text style={styles.simTitle}>Airbnb-Style Auto Check-In & Check-Out</Text>
              <Badge
                label={staySchedule.autoEnabled ? 'Auto Schedule' : 'Owner Managed'}
                bg={staySchedule.autoEnabled ? SemanticColors.infoSoft : BrandColors.warmGoldSoft}
                fg={staySchedule.autoEnabled ? SemanticColors.info : BrandColors.warmGoldDark}
              />
            </View>
            <Text style={styles.simSub}>
              {staySchedule.autoEnabled
                ? `Automatically checks in at ${apt.checkInTime} (${formatFullDate(booking.checkInDate)}) and checks out at ${apt.checkOutTime} (${formatFullDate(booking.checkOutDate)}), starting the 8h Owner Escrow release timer.`
                : `Owner verifies check-in (${apt.checkInTime}) and check-out (${apt.checkOutTime}) manually for this stay.`}
            </Text>
            {booking.checkInVerifiedAt ? (
              <Text style={styles.scheduleMeta}>
                ✓ Checked In: {formatDateTime(booking.checkInVerifiedAt)}
                {staySchedule.checkInSourceLabel ? ` (${staySchedule.checkInSourceLabel})` : ''}
              </Text>
            ) : null}
            {booking.checkOutVerifiedAt ? (
              <Text style={styles.scheduleMeta}>
                ✓ Checked Out: {formatDateTime(booking.checkOutVerifiedAt)}
                {staySchedule.checkOutSourceLabel ? ` (${staySchedule.checkOutSourceLabel})` : ''}
              </Text>
            ) : null}
            {booking.status === 'confirmed' ? (
              <Button
                title="I've Arrived • Self Check-In Now"
                variant="outline"
                size="sm"
                icon="log-in-outline"
                onPress={() => {
                  verifyCheckIn(booking.id, 'guest_self');
                  setNotice('Self check-in completed! Owner has been notified.');
                }}
              />
            ) : null}
            {booking.status === 'checked_in' ? (
              <Button
                title="Early Check-Out • Complete Stay & Review"
                variant="gold"
                size="sm"
                icon="log-out-outline"
                onPress={() => {
                  verifyCheckOut(booking.id, 'guest_self');
                  setNotice('Checked out! You can now publish an Airbnb-style review below.');
                }}
              />
            ) : null}
            <View style={{ marginTop: 4, gap: 8 }}>
              {booking.arrivalPhotoUrl ? (
                <Image
                  source={{ uri: booking.arrivalPhotoUrl }}
                  style={{ width: '100%', height: 140, borderRadius: Radii.md }}
                />
              ) : null}
              <Button
                title={
                  uploadingArrivalPhoto
                    ? 'Uploading to Cloudinary...'
                    : booking.arrivalPhotoUrl
                    ? 'Update Arrival / Stay Photo (Cloudinary)'
                    : 'Upload Arrival / Stay Photo (Cloudinary)'
                }
                variant="outline"
                size="sm"
                icon="camera-outline"
                loading={uploadingArrivalPhoto}
                onPress={async () => {
                  setUploadingArrivalPhoto(true);
                  try {
                    const res = await pickAndUploadImage({
                      folder: 'roamverly/stay-arrivals',
                      aspect: [16, 10],
                      appMode,
                    });
                    if (res) {
                      attachGuestBookingPhoto(booking.id, res.url);
                      setNotice('Uploaded arrival photo via Cloudinary.');
                    }
                  } catch (err) {
                    showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.', 'danger');
                  } finally {
                    setUploadingArrivalPhoto(false);
                  }
                }}
              />
            </View>
          </Card>
        ) : null}

        {access.isUnlocked ? (
          <Card style={styles.guideCard}>
            <View style={styles.guideHeaderRow}>
              <View style={styles.guideHeader}>
                <Ionicons name="key-outline" size={20} color={BrandColors.warmGold} />
                <Text style={styles.guideTitle}>Room Key & Wi-Fi Guide</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowSecrets((v) => !v)}
                style={styles.eyePill}
              >
                <Ionicons
                  name={showSecrets ? 'eye-off-outline' : 'eye-outline'}
                  size={14}
                  color={BrandColors.warmGold}
                />
                <Text style={styles.eyePillText}>{showSecrets ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.guideSub}>
              {access.accessMethod} • {booking.unitCode || apt.title}
            </Text>

            <View style={styles.secretBox}>
              <View style={styles.secretInfo}>
                <Text style={styles.secretLabel}>ROOM DOOR PASSWORD / KEY CODE</Text>
                <Text style={styles.secretCode}>
                  {showSecrets ? access.roomAccessCode : '•••••'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleCopy('Door Code', access.roomAccessCode)}
                style={styles.copyBtnGold}
              >
                <Ionicons name="copy-outline" size={14} color={BrandColors.white} />
                <Text style={styles.copyBtnGoldText}>
                  {copiedLabel === 'Door Code' ? 'Copied!' : 'Copy PIN'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.secretBox}>
              <View style={styles.secretInfo}>
                <Text style={styles.secretLabel}>WI-FI NETWORK & PASSWORD</Text>
                <Text style={styles.wifiName}>{access.wifiName}</Text>
                <Text style={styles.wifiPass}>
                  Password: {showSecrets ? access.wifiPassword : '••••••••'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleCopy('Wi-Fi Password', access.wifiPassword)}
                style={styles.copyBtnOutline}
              >
                <Ionicons name="wifi-outline" size={14} color={BrandColors.warmGold} />
                <Text style={styles.copyBtnOutlineText}>
                  {copiedLabel === 'Wi-Fi Password' ? 'Copied!' : 'Copy Wi-Fi'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.guideLine}>Address: {apt.address}</Text>
            <Text style={styles.guideLine}>
              Check-in: {apt.checkInTime} • Check-out: {apt.checkOutTime}
            </Text>
            <Text style={styles.guideLine}>Arrival Notes: {access.arrivalNotes}</Text>

            <TouchableOpacity
              onPress={() =>
                handleCopy('Full Check-in Guide', formatCheckInGuideText(apt, booking))
              }
              style={styles.copyAllBtn}
            >
              <Ionicons name="share-outline" size={15} color={BrandColors.ivory} />
              <Text style={styles.copyAllText}>
                {copiedLabel === 'Full Check-in Guide'
                  ? 'Full Guide Copied!'
                  : 'Copy Full Check-In & Wi-Fi Guide'}
              </Text>
            </TouchableOpacity>
          </Card>
        ) : (
          <Card style={styles.lockedGuideCard}>
            <View style={styles.guideHeader}>
              <Ionicons name="lock-closed-outline" size={19} color={BrandColors.warmGoldDark} />
              <Text style={styles.lockedGuideTitle}>Room Key & Wi-Fi Password (Locked)</Text>
            </View>
            <Text style={styles.lockedGuideSub}>
              {booking.keyShareStatus === 'locked'
                ? 'The owner is holding the room key code until arrival/check-in. Message the owner if you have arrived.'
                : 'For property security, your unique door password and Wi-Fi password unlock right after booking payment is confirmed.'}
            </Text>
            <View style={styles.lockedPreviewRow}>
              <Text style={styles.lockedLabel}>Door Code: ••••#</Text>
              <Text style={styles.lockedLabel}>Wi-Fi Password: ••••••••</Text>
            </View>
          </Card>
        )}

        <IdentityProofCard
          title="Verified Owner Identity & Property Proof"
          subtitle={
            booking.hostBusinessName
              ? `${booking.hostBusinessName} • Related Stay Host`
              : 'Related Stay Host Verification'
          }
          personName={booking.hostName}
          avatarUrl={booking.hostAvatarUrl}
          kyc={booking.hostKyc}
          panNumber={booking.hostPanNumber}
          aadhaarLast4={booking.hostAadhaarLast4}
          aadhaarDocUrl={booking.hostAadhaarDocUrl}
          propertyDocName={booking.hostPropertyDocName}
          propertyDocUrl={booking.hostPropertyDocUrl}
          compact
          onEditPress={() =>
            router.push({ pathname: '/(guest)/host/[id]', params: { id: booking.hostId } })
          }
          editLabel="Owner Profile"
        />

        <View style={styles.actionGrid}>
          <Button
            title="Message Owner"
            variant="outline"
            icon="chatbubble-outline"
            onPress={async () => {
              const cid = await startConversationForBooking(booking.id);
              router.push({ pathname: '/(guest)/chat/[id]', params: { id: cid } });
            }}
            style={styles.halfBtn}
          />
          <Button
            title="Payment Receipt"
            variant="outline"
            icon="receipt-outline"
            onPress={() => router.push('/(guest)/payments')}
            style={styles.halfBtn}
          />
        </View>

        {canModifyOrCancel ? (
          <Card style={styles.manageCard}>
            <Text style={styles.cardHeading}>Modify or Cancel Booking</Text>
            {editingDates ? (
              <View>
                <StayDateRangePicker
                  label="Select New Stay Dates"
                  checkInDate={newIn}
                  checkOutDate={newOut}
                  apartment={apt}
                  onChangeRange={(nextIn, nextOut) => {
                    setNewIn(nextIn);
                    setNewOut(nextOut);
                    setDateError(undefined);
                  }}
                />
                {dateError ? <Text style={{ color: SemanticColors.danger, marginBottom: 8, fontSize: 12 }}>{dateError}</Text> : null}
                <View style={styles.actionGrid}>
                  <Button
                    title="Cancel"
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      setEditingDates(false);
                      setDateError(undefined);
                    }}
                    style={styles.halfBtn}
                  />
                  <Button
                    title="Save Date Change"
                    size="sm"
                    onPress={async () => {
                      if (!isValidIsoDateRange(newIn, newOut)) {
                        setDateError('Enter valid YYYY-MM-DD dates with Check-out after Check-in.');
                        return;
                      }
                      setDateError(undefined);
                      try {
                        await requestGuestBookingChange(booking.id, newIn.trim(), newOut.trim(), booking.adults);
                        setEditingDates(false);
                        setNotice('Stay dates & quote updated.');
                      } catch (err) {
                        setDateError(err instanceof Error ? err.message : 'Unable to update dates.');
                      }
                    }}
                    style={styles.halfBtn}
                  />
                </View>
              </View>
            ) : confirmCancel ? (
              <View style={styles.cancelConfirmBox}>
                <Text style={styles.cancelConfirmTitle}>Confirm Cancellation?</Text>
                <Text style={styles.cancelConfirmSub}>
                  {booking.paymentStatus === 'captured'
                    ? `Under the ${booking.cancellationPolicySnapshot} policy, your automatic refund is ${formatInrFromPaise(refundPreviewPaise)}.`
                    : 'No payment was captured yet. Your inventory hold will be released immediately.'}
                </Text>
                <View style={styles.actionGrid}>
                  <Button
                    title="Keep Stay"
                    variant="outline"
                    size="sm"
                    onPress={() => setConfirmCancel(false)}
                    style={styles.halfBtn}
                  />
                  <Button
                    title="Confirm Cancel"
                    variant="danger"
                    size="sm"
                    onPress={async () => {
                      await cancelGuestBooking(booking.id);
                      setConfirmCancel(false);
                      setNotice(
                        refundPreviewPaise > 0
                          ? `Booking cancelled. Refund of ${formatInrFromPaise(refundPreviewPaise)} processed.`
                          : 'Booking cancelled.'
                      );
                    }}
                    style={styles.halfBtn}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.actionGrid}>
                <Button
                  title="Change Dates"
                  variant="outline"
                  size="sm"
                  onPress={() => setEditingDates(true)}
                  style={styles.halfBtn}
                />
                <Button
                  title="Cancel Booking"
                  variant="danger"
                  size="sm"
                  onPress={() => setConfirmCancel(true)}
                  style={styles.halfBtn}
                />
              </View>
            )}
            <Text style={styles.policyNote}>
              Cancellation snapshot: {booking.cancellationPolicySnapshot} policy. Eligible refunds
              compute automatically on cancel.
            </Text>
          </Card>
        ) : null}

        {canReview ? (
          <ReviewFormCard
            heading="Rate Your Completed Stay"
            submitLabel="Publish Stay Review"
            onSubmit={(nextRating, nextComment, nextCategories, photos) => {
              submitGuestReview(booking.id, nextRating, nextComment, nextCategories, photos);
              setNotice('Thank you! Your review has been published to the listing.');
            }}
          />
        ) : booking.reviewed && existingReview ? (
          editingReview ? (
            <ReviewFormCard
              heading="Edit Your Stay Review"
              initialRating={existingReview.rating}
              initialCategories={existingReview.categories}
              initialComment={existingReview.comment}
              initialPhotos={existingReview.photos}
              submitLabel="Save Review Edits"
              onCancel={() => setEditingReview(false)}
              onSubmit={(nextRating, nextComment, nextCategories, photos) => {
                editGuestReview(existingReview.id, nextRating, nextComment, nextCategories, photos);
                setEditingReview(false);
                setNotice('Updated your published stay review.');
              }}
            />
          ) : (
            <Card>
              <View style={styles.reviewHeaderRow}>
                <Text style={styles.cardHeading}>Your Published Review</Text>
                <Text style={styles.reviewStars}>{'★'.repeat(existingReview.rating)}</Text>
              </View>
              <Text style={styles.reviewBody}>{existingReview.comment}</Text>
              <ReviewPhotosStrip photos={existingReview.photos} />
              {existingReview.categories ? (
                <Text style={styles.reviewCats}>
                  Cleanliness {existingReview.categories.cleanliness}★ • Check-in{' '}
                  {existingReview.categories.checkIn}★ • Comm {existingReview.categories.communication}
                  ★ • Wi-Fi {existingReview.categories.wifiAndAccuracy}★
                </Text>
              ) : null}
              {existingReview.updatedAt ? (
                <Text style={styles.policyNote}>Edited on {existingReview.updatedAt}</Text>
              ) : null}
              {existingReview.hostReply ? (
                <View style={styles.hostReplyBox}>
                  <Text style={styles.hostReplyLabel}>Host Reply:</Text>
                  <Text style={styles.hostReplyMeta}>{existingReview.hostReply}</Text>
                </View>
              ) : null}
              <View style={[styles.actionGrid, { marginTop: 10 }]}>
                <Button
                  title="Edit Review"
                  size="sm"
                  variant="outline"
                  icon="create-outline"
                  onPress={() => setEditingReview(true)}
                  style={styles.halfBtn}
                />
                <Button
                  title="Delete Review"
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    void confirmAction({
                      title: 'Delete Review',
                      message: 'Are you sure you want to delete your stay review?',
                      confirmText: 'Delete',
                      tone: 'danger',
                      onConfirm: async () => {
                        await deleteGuestReview(existingReview.id);
                        setNotice('Review deleted — you can submit a new review below.');
                      },
                    });
                  }}
                  style={styles.halfBtn}
                />
              </View>
            </Card>
          )
        ) : booking.reviewed ? (
          <Card>
            <Text style={styles.reviewedNote}>✓ Thank you! Your review has been published.</Text>
          </Card>
        ) : null}

        <SupportContactCard
          role="guest"
          bookingReference={booking.reference}
          title="Stay, Cancellation & Refund Support"
          compact
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: Spacing.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  aptTitle: { ...Typography.h2, color: BrandColors.deepNavy },
  sub: { ...Typography.body, color: SemanticColors.textSecondary, marginTop: 3 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { ...Typography.bodyMedium, color: SemanticColors.textSecondary },
  priceVal: { ...Typography.h2, color: BrandColors.deepNavy },
  refundBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: SemanticColors.infoSoft,
  },
  refundText: { ...Typography.caption, color: SemanticColors.info, fontWeight: '700' },
  guideCard: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy, gap: 8 },
  guideHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  guideHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  guideTitle: { ...Typography.h3, color: BrandColors.warmGold },
  guideSub: { ...Typography.caption, color: '#D7DFEB' },
  eyePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(200, 169, 106, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  eyePillText: { fontSize: 12, fontWeight: '700', color: BrandColors.warmGold },
  secretBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(200, 169, 106, 0.3)',
    borderRadius: Radii.md,
    padding: 12,
  },
  secretInfo: { flex: 1, gap: 2 },
  secretLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: BrandColors.warmGold },
  secretCode: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: BrandColors.white,
    fontVariant: ['tabular-nums'],
  },
  wifiName: { ...Typography.bodySemi, color: BrandColors.white },
  wifiPass: { ...Typography.bodyMedium, color: BrandColors.warmGold, fontVariant: ['tabular-nums'] },
  copyBtnGold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.warmGold,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: Radii.sm,
  },
  copyBtnGoldText: { fontSize: 12, fontWeight: '800', color: BrandColors.white },
  copyBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: Radii.sm,
  },
  copyBtnOutlineText: { fontSize: 12, fontWeight: '700', color: BrandColors.warmGold },
  copyAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    paddingVertical: 9,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  copyAllText: { fontSize: 12, fontWeight: '700', color: BrandColors.ivory },
  lockedGuideCard: {
    backgroundColor: BrandColors.warmGoldSoft,
    borderColor: BrandColors.warmGold,
    gap: 6,
  },
  lockedGuideTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  lockedGuideSub: { ...Typography.caption, color: BrandColors.charcoal, lineHeight: 18 },
  lockedPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  lockedLabel: { ...Typography.caption, fontWeight: '700', color: BrandColors.warmGoldDark },
  guideLine: { ...Typography.body, color: BrandColors.ivory },
  actionGrid: { flexDirection: 'row', gap: 10 },
  halfBtn: { flex: 1 },
  manageCard: { gap: 10 },
  cancelConfirmBox: {
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.dangerSoft,
    gap: 8,
  },
  cancelConfirmTitle: { ...Typography.h3, color: SemanticColors.danger },
  cancelConfirmSub: { ...Typography.caption, color: BrandColors.charcoal, lineHeight: 18 },
  cardHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 4 },
  policyNote: { ...Typography.caption, color: SemanticColors.textSecondary },
  simBox: {
    backgroundColor: '#EEF2F8',
    borderColor: SemanticColors.borderStrong,
    gap: 8,
  },
  simTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  simSub: { ...Typography.caption, color: SemanticColors.textSecondary },
  scheduleMeta: { ...Typography.caption, color: SemanticColors.success, fontWeight: '700' },
  starRow: { flexDirection: 'row', gap: 8, marginVertical: 10 },
  reviewedNote: { ...Typography.bodySemi, color: SemanticColors.success },
  reviewHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewStars: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 15 },
  reviewBody: { ...Typography.body, color: BrandColors.charcoal, marginTop: 4 },
  reviewCats: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 6 },
  hostReplyBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: BrandColors.ivory,
  },
  hostReplyLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  hostReplyMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
});
