import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AppHeader,
  Badge,
  Card,
  DemoBanner,
  Divider,
  ScreenWrapper,
} from '../../../src/components/UI';
import { IdentityProofCard } from '../../../src/components/IdentityProofCard';
import { roamverlyApi } from '../../../src/services/api';
import { useAppState } from '../../../src/store/AppStateContext';
import { PaymentTransaction } from '../../../src/types/models';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import {
  formatDateTime,
  formatFullDate,
  formatInrFromPaise,
  getPaymentStatusMeta,
  getSettlementStatusMeta,
} from '../../../src/utils/format';

export default function AdminPaymentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { appMode, payments, bookings } = useAppState();
  const [liveDetail, setLiveDetail] = useState<{
    payment: Record<string, any>;
    refunds: Array<Record<string, any>>;
  } | null>(null);

  useEffect(() => {
    if (appMode !== 'live' || !id || !/^[a-f\d]{24}$/i.test(id)) return;
    let active = true;
    void roamverlyApi
      .getAdminPaymentDetails(id)
      .then(({ data }) => {
        if (active && data?.payment) {
          setLiveDetail({
            payment: data.payment,
            refunds: Array.isArray(data.refunds) ? data.refunds : [],
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [appMode, id]);

  const rawPay = liveDetail?.payment;
  const rawBkg =
    rawPay?.bookingId && typeof rawPay.bookingId === 'object' ? rawPay.bookingId : undefined;
  const fallbackTx: PaymentTransaction | undefined = rawPay
    ? {
        id: String(rawPay._id),
        bookingId: String(rawBkg?._id || rawPay.bookingId),
        bookingReference: rawPay.bookingReference,
        guestId: String(rawPay.guestUserId?._id || rawPay.guestUserId),
        guestName: rawPay.guestUserId?.name || 'Guest',
        guestEmail: rawPay.guestUserId?.email,
        guestKyc: rawPay.guestUserId?.kycVerification,
        hostId: String(
          rawBkg?.hostProfileId || rawPay.hostUserId?._id || rawPay.hostUserId
        ),
        hostName: rawPay.hostUserId?.name || 'Host',
        hostEmail: rawPay.hostUserId?.email,
        hostKyc: rawPay.hostUserId?.kycVerification,
        method: rawPay.method || 'UPI',
        status: rawPay.status,
        grossAmountPaise: rawPay.grossAmountPaise,
        commissionPaise: rawPay.commissionPaise,
        gatewayFeePaise: rawPay.gatewayFeePaise || 0,
        hostPayablePaise: rawPay.hostPayablePaise,
        refundAmountPaise: rawPay.refundAmountPaise || 0,
        refundStatus: rawPay.refundStatus || 'none',
        settlementStatus: rawPay.settlementStatus || 'held',
        releaseEligibilityLabel:
          rawPay.settlementStatus === 'settled' ? 'Settled' : 'Held • Checkout + 8h',
        providerOrderId: rawPay.providerOrderId,
        providerPaymentId: rawPay.providerPaymentId || '',
        providerTransferId: rawPay.providerTransferId,
        providerRefundId: rawPay.providerRefundId,
        createdAt: rawPay.createdAt,
        isDemo: Boolean(rawPay.isDemo),
      }
    : undefined;

  const tx = payments.find((p) => p.id === id) || fallbackTx;
  const stateBooking = tx ? bookings.find((b) => b.id === tx.bookingId) : undefined;
  const linkedBooking = stateBooking || (rawBkg
    ? {
        id: String(rawBkg._id),
        apartmentTitle: rawBkg.apartmentId?.title || 'Apartment Stay',
        checkInDate: rawBkg.checkInDate,
        checkOutDate: rawBkg.checkOutDate,
        unitCode: rawBkg.unitCode,
        status: rawBkg.status || 'confirmed',
        checkInVerifiedAt: rawBkg.checkInVerifiedAt,
        checkOutVerifiedAt: rawBkg.checkOutVerifiedAt,
        settlementEligibleAt: rawBkg.settlementEligibleAt,
        settledAt: rawBkg.settledAt,
        holdReason: undefined as string | undefined,
      }
    : undefined);

  if (!tx) {
    return (
      <ScreenWrapper>
        <AppHeader title="Payment Details" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>Payment record not found.</Text>
      </ScreenWrapper>
    );
  }

  const pMeta = getPaymentStatusMeta(tx.status);
  const sMeta = getSettlementStatusMeta(tx.settlementStatus);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner roleLabel="ADMIN • ESCROW AUDIT" note="Read-only transaction verification" />
      <AppHeader
        title={tx.bookingReference}
        subtitle={`Transaction ${tx.id} (Read-Only)`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        <Card>
          <View style={styles.badges}>
            <Badge label={`Payment: ${pMeta.label}`} bg={pMeta.bg} fg={pMeta.fg} />
            <Badge label={`Settlement: ${sMeta.label}`} bg={sMeta.bg} fg={sMeta.fg} />
          </View>
          <Text style={styles.gross}>{formatInrFromPaise(tx.grossAmountPaise)}</Text>
          <Text style={styles.sub}>
            {tx.method} • Created {formatDateTime(tx.createdAt)}
          </Text>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Booking & Party References</Text>
          <Row label="Booking Reference" value={tx.bookingReference} />
          <Row label="Booking ID" value={tx.bookingId} />
          {linkedBooking ? (
            <>
              <Row label="Apartment" value={linkedBooking.apartmentTitle} />
              <Row
                label="Stay Dates"
                value={`${formatFullDate(linkedBooking.checkInDate)} → ${formatFullDate(linkedBooking.checkOutDate)}`}
              />
              <Row label="Physical Unit" value={linkedBooking.unitCode || 'Pending Assignment'} />
            </>
          ) : null}
          <Row label="Guest Reference" value={`${tx.guestName} (${tx.guestId})`} />
          <Row label="Owner Reference" value={`${tx.hostName} (${tx.hostId})`} />
          <TouchableOpacity
            onPress={() =>
              router.push({ pathname: '/(admin)/host/[id]', params: { id: tx.hostId } })
            }
            style={styles.hostProfileBtn}
          >
            <Text style={styles.hostProfileBtnText}>Inspect Owner Profile & KYC →</Text>
          </TouchableOpacity>
        </Card>

        {tx.guestKyc || stateBooking?.guestKyc ? (
          <IdentityProofCard
            title="Guest Identity Proof (Admin Audit)"
            subtitle={tx.guestEmail || stateBooking?.guestEmail || tx.bookingReference}
            personName={tx.guestName}
            kyc={tx.guestKyc || stateBooking?.guestKyc}
            compact
          />
        ) : null}

        {tx.hostKyc || stateBooking?.hostKyc ? (
          <IdentityProofCard
            title="Property Owner Identity Proof (Admin Audit)"
            subtitle={tx.hostEmail || tx.hostId}
            personName={tx.hostName}
            kyc={tx.hostKyc || stateBooking?.hostKyc}
            panNumber={stateBooking?.hostPanNumber}
            aadhaarLast4={stateBooking?.hostAadhaarLast4}
            aadhaarDocUrl={stateBooking?.hostAadhaarDocUrl}
            propertyDocUrl={stateBooking?.hostPropertyDocUrl}
            propertyDocName={stateBooking?.hostPropertyDocName}
            compact
          />
        ) : null}

        {linkedBooking ? (
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Stay Verification & 8h Audit Trail</Text>
            <Row label="Booking Status" value={linkedBooking.status.replace(/_/g, ' ')} />
            <Row
              label="Check-In Verified"
              value={
                linkedBooking.checkInVerifiedAt
                  ? formatDateTime(linkedBooking.checkInVerifiedAt)
                  : 'Pending'
              }
            />
            <Row
              label="Check-Out Verified"
              value={
                linkedBooking.checkOutVerifiedAt
                  ? formatDateTime(linkedBooking.checkOutVerifiedAt)
                  : 'Pending'
              }
            />
            <Row
              label="8h Eligible At"
              value={
                linkedBooking.settlementEligibleAt
                  ? formatDateTime(linkedBooking.settlementEligibleAt)
                  : 'Starts on Check-Out'
              }
            />
            <Row
              label="Settled At"
              value={linkedBooking.settledAt ? formatDateTime(linkedBooking.settledAt) : 'Not settled'}
            />
            {linkedBooking.holdReason ? (
              <Row label="Hold / Audit Note" value={linkedBooking.holdReason} />
            ) : null}
          </Card>
        ) : null}

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Admin Escrow & 8h Settlement Flow (Read-Only)</Text>
          <Row
            label="1. Guest Payment Held"
            value={`${formatInrFromPaise(tx.grossAmountPaise)} → Admin Escrow Account`}
          />
          <Row
            label="2. Platform Commission Fee"
            value={`-${formatInrFromPaise(tx.commissionPaise)} (Admin Retained)`}
          />
          <Row
            label="3. Gateway / Route Fee Est."
            value={formatInrFromPaise(tx.gatewayFeePaise)}
          />
          <Row
            label={
              tx.settlementStatus === 'settled'
                ? '4. Owner Account Received (8h+)'
                : '4. Owner Account Pending (After 8h)'
            }
            value={formatInrFromPaise(tx.hostPayablePaise)}
          />
          <Row label="Refund Amount" value={formatInrFromPaise(tx.refundAmountPaise)} />
          <Row label="Refund Status" value={tx.refundStatus} />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Release Eligibility & Provider Refs</Text>
          <Row label="Release Eligibility" value={tx.releaseEligibilityLabel} />
          <Row label="Provider Order ID" value={tx.providerOrderId} />
          <Row label="Provider Payment ID" value={tx.providerPaymentId} />
          {tx.providerTransferId ? (
            <Row label="Route Transfer ID" value={tx.providerTransferId} />
          ) : null}
          {tx.providerRefundId ? (
            <Row label="Provider Refund ID" value={tx.providerRefundId} />
          ) : null}
          {liveDetail?.refunds && liveDetail.refunds.length > 0 ? (
            liveDetail.refunds.map((rf, idx) => (
              <Row
                key={String(rf._id || idx)}
                label={`Refund Record #${idx + 1} (${String(rf.status || 'processed')})`}
                value={`${formatInrFromPaise(Number(rf.amountPaise || 0))} • ${String(rf.policyReason || rf.providerRefundId || '')}`}
              />
            ))
          ) : null}
          <Divider />
          <Text style={styles.readOnlyNote}>
            Read-only finance audit: Payout release, retry, refund approval, and commission edits are
            disabled for Admin Viewer accounts.
          </Text>
        </Card>
      </View>
    </ScreenWrapper>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  badges: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  gross: { ...Typography.hero, color: BrandColors.deepNavy },
  sub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 4 },
  sectionCard: { gap: 6 },
  sectionTitle: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  rowLabel: { ...Typography.caption, color: SemanticColors.textSecondary },
  rowVal: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  hostProfileBtn: {
    marginTop: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    alignItems: 'center',
  },
  hostProfileBtnText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  readOnlyNote: { ...Typography.caption, color: SemanticColors.textMuted },
});
