import React from 'react';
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
import { useAppState } from '../../../src/store/AppStateContext';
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
  const { payments, bookings } = useAppState();
  const tx = payments.find((p) => p.id === id);
  const linkedBooking = tx ? bookings.find((b) => b.id === tx.bookingId) : undefined;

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
      <DemoBanner roleLabel="ADMIN • READ-ONLY DETAIL" note="No mutation endpoints in Option 1" />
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
          <Divider />
          <Text style={styles.readOnlyNote}>
            Read-only view enforced: Payout release, retry, refund approval, and commission edits are
            disabled in Option 1 MVP.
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
