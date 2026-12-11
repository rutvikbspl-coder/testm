import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SupportContactCard } from '../../src/components/SupportContactCard';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  ScreenWrapper,
  StatusBanner,
} from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import {
  formatDateTime,
  formatInrFromPaise,
  getSettlementStatusMeta,
} from '../../src/utils/format';

export default function HostEarningsScreen() {
  const {
    bookings,
    currentUser,
    confirmAction,
    advanceSettlementClock8h,
  } = useAppState();
  const [notice, setNotice] = useState<string | undefined>();

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const paidHostBookings = bookings.filter(
    (b) =>
      b.hostId === hostId &&
      ['captured', 'partially_refunded', 'refunded'].includes(b.paymentStatus)
  );

  const grossTotal = paidHostBookings.reduce((s, b) => s + b.grossAmountPaise, 0);
  const commissionTotal = paidHostBookings.reduce((s, b) => s + b.commissionPaise, 0);
  const adminHeldGross = paidHostBookings
    .filter((b) => b.settlementStatus !== 'settled')
    .reduce((s, b) => s + b.grossAmountPaise, 0);
  const heldNetTotal = paidHostBookings
    .filter((b) => b.settlementStatus !== 'settled')
    .reduce((s, b) => s + b.hostPayablePaise, 0);
  const settledNetTotal = paidHostBookings
    .filter((b) => b.settlementStatus === 'settled')
    .reduce((s, b) => s + b.hostPayablePaise, 0);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="OWNER EARNINGS & ESCROW"
        note="Guest Pays → Admin Escrow Hold → Checkout + 8h → Owner Account"
      />
      <AppHeader
        title="Earnings & 8h Escrow"
        subtitle="Admin hold, commission deduction & Owner bank payouts"
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Owner Net Earnings (Gross − Commission)</Text>
          <Text style={styles.summaryHero}>{formatInrFromPaise(heldNetTotal + settledNetTotal)}</Text>
          <View style={styles.summaryGrid}>
            <View>
              <Text style={styles.miniLabel}>Admin Escrow Held</Text>
              <Text style={[styles.miniVal, { color: BrandColors.warmGold }]}>
                {formatInrFromPaise(adminHeldGross)}
              </Text>
            </View>
            <View>
              <Text style={styles.miniLabel}>Commission Fee</Text>
              <Text style={styles.miniVal}>-{formatInrFromPaise(commissionTotal)}</Text>
            </View>
            <View>
              <Text style={styles.miniLabel}>Credited to Owner</Text>
              <Text style={[styles.miniVal, { color: '#6EE7B7' }]}>
                {formatInrFromPaise(settledNetTotal)}
              </Text>
            </View>
          </View>
          <Divider />
          <View style={styles.flowBox}>
            <Text style={styles.flowTitle}>Escrow &amp; 8-Hour Settlement Flow</Text>
            <Text style={styles.flowStep}>
              1. Guest Pays → 100% of Gross ({formatInrFromPaise(grossTotal)} total) goes directly into Bistro &amp; Bed Escrow Account.
            </Text>
            <Text style={styles.flowStep}>
              2. Held During Stay &amp; 8 Hours Post Check-Out → Protects guest check-in &amp; dispute window.
            </Text>
            <Text style={styles.flowStep}>
              3. After 8 Hours → Platform deducts Commission Fee (₹1,000/booking) and transfers Net Payout to {currentUser?.hostProfile?.payoutBankLabel || 'Verified Payout Bank'}.
            </Text>
          </View>
        </Card>

        {paidHostBookings.map((b) => {
          const sMeta = getSettlementStatusMeta(b.settlementStatus);
          const isSettled = b.settlementStatus === 'settled';
          return (
            <Card key={b.id} style={styles.txCard}>
              <View style={styles.topRow}>
                <Text style={styles.ref}>
                  {b.reference} • {b.guestName}
                </Text>
                <Badge label={sMeta.label} bg={sMeta.bg} fg={sMeta.fg} />
              </View>
              <Text style={styles.apt}>{b.apartmentTitle}</Text>
              <Divider />
              <View style={styles.finLine}>
                <Text style={styles.finLabel}>
                  1. Guest Paid ({isSettled ? 'Cleared Escrow' : 'Held in Admin Account'})
                </Text>
                <Text style={styles.finVal}>{formatInrFromPaise(b.grossAmountPaise)}</Text>
              </View>
              <View style={styles.finLine}>
                <Text style={styles.finLabel}>2. Platform Commission Fee</Text>
                <Text style={styles.finVal}>-{formatInrFromPaise(b.commissionPaise)}</Text>
              </View>
              {(b.refundAmountPaise || 0) > 0 ? (
                <View style={styles.finLine}>
                  <Text style={[styles.finLabel, { color: SemanticColors.info }]}>
                    Guest Refunded
                  </Text>
                  <Text style={[styles.finVal, { color: SemanticColors.info }]}>
                    -{formatInrFromPaise(b.refundAmountPaise)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.finLine}>
                <Text style={styles.finNetLabel}>
                  {isSettled ? '3. Received by Owner Account' : '3. Owner Receives After 8h'}
                </Text>
                <Text style={styles.finNetVal}>{formatInrFromPaise(b.hostPayablePaise)}</Text>
              </View>
              {b.checkOutVerifiedAt ? (
                <Text style={styles.timeMeta}>
                  Checkout verified: {formatDateTime(b.checkOutVerifiedAt)}
                </Text>
              ) : null}
              {b.holdReason ? <Text style={styles.holdReason}>{b.holdReason}</Text> : null}

              {!isSettled && b.hostPayablePaise > 0 ? (
                <Button
                  title={
                    b.status === 'checked_out'
                      ? `Release Payout (+8h) • ${formatInrFromPaise(b.hostPayablePaise)}`
                      : `Complete Checkout + 8h Settlement • ${formatInrFromPaise(b.hostPayablePaise)}`
                  }
                  variant="gold"
                  size="sm"
                  onPress={() => {
                    void confirmAction({
                      title: 'Release Payout After 8h Hold',
                      message: `Complete 8-hour escrow hold and credit ${formatInrFromPaise(b.hostPayablePaise)} for ${b.reference}?`,
                      confirmText: 'Release Payout',
                      tone: 'primary',
                      onConfirm: () => {
                        advanceSettlementClock8h(b.id);
                        setNotice(
                          `Escrow hold completed! Platform deducted ${formatInrFromPaise(b.commissionPaise)} commission and credited ${formatInrFromPaise(b.hostPayablePaise)} to Owner Account for ${b.reference}.`
                        );
                      },
                    });
                  }}
                  style={{ marginTop: 10 }}
                />
              ) : null}
              <Button
                title="Open Booking & Stay Ops"
                variant="outline"
                size="sm"
                onPress={() =>
                  router.push({ pathname: '/(host)/booking/[id]', params: { id: b.id } })
                }
                style={{ marginTop: 8 }}
              />
            </Card>
          );
        })}

        <SupportContactCard
          role="host"
          title="Escrow (+8h) & Payout Support"
          compact
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  summaryCard: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  summaryLabel: { ...Typography.caption, color: '#CBD5E1' },
  summaryHero: { ...Typography.hero, color: BrandColors.white, marginTop: 4 },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  miniLabel: { fontSize: 11, color: '#CBD5E1' },
  miniVal: { ...Typography.h3, color: BrandColors.white, marginTop: 2 },
  flowBox: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 10,
    borderRadius: Radii.md,
    gap: 5,
  },
  flowTitle: { ...Typography.caption, color: BrandColors.warmGold, fontWeight: '800' },
  flowStep: { fontSize: 12, color: '#E2E8F0', lineHeight: 17 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  toggleSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  txCard: { padding: Spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  ref: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  apt: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  finLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  finLabel: { ...Typography.body, color: SemanticColors.textSecondary, flex: 1 },
  finVal: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  finNetLabel: { ...Typography.h3, color: BrandColors.deepNavy, marginTop: 3, flex: 1 },
  finNetVal: { ...Typography.h3, color: SemanticColors.success, marginTop: 3 },
  timeMeta: { ...Typography.caption, color: SemanticColors.info, marginTop: 6 },
  holdReason: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    backgroundColor: SemanticColors.background,
    padding: 8,
    borderRadius: Radii.sm,
    marginTop: 6,
  },
});
