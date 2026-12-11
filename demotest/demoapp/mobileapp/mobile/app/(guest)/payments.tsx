import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SupportContactCard } from '../../src/components/SupportContactCard';
import { AppHeader, Badge, Button, Card, DemoBanner, Divider, EmptyState, ScreenWrapper } from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { formatDateTime, formatInrFromPaise, getPaymentStatusMeta } from '../../src/utils/format';

export default function GuestPaymentHistoryScreen() {
  const { appMode, payments, currentUser } = useAppState();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const guestId = currentUser?.id;
  const guestPayments = payments.filter(
    (p) => p.guestId === guestId || (!guestId && p.guestId === 'usr_guest_01')
  );

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="PAYMENT HISTORY"
        note="Live Razorpay receipts, escrow status & refunds"
      />
      <AppHeader
        title="Payment History"
        subtitle="Transactions, receipts & refund statuses"
        onBack={() => router.back()}
      />
      <View style={styles.wrap}>
        {guestPayments.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No payments yet"
            message="Completed and pending booking payments will appear here."
          />
        ) : (
          guestPayments.map((tx) => {
            const meta = getPaymentStatusMeta(tx.status);
            const open = expandedId === tx.id;
            return (
              <Card
                key={tx.id}
                onPress={() => setExpandedId(open ? null : tx.id)}
                style={styles.card}
              >
                <View style={styles.topRow}>
                  <View>
                    <Text style={styles.ref}>{tx.bookingReference}</Text>
                    <Text style={styles.date}>{formatDateTime(tx.createdAt)} • {tx.method}</Text>
                  </View>
                  <View style={styles.rightCol}>
                    <Text style={styles.amount}>{formatInrFromPaise(tx.grossAmountPaise)}</Text>
                    <Badge label={meta.label} bg={meta.bg} fg={meta.fg} />
                  </View>
                </View>

                {open ? (
                  <View style={styles.receiptBox}>
                    <Divider />
                    <Text style={styles.receiptTitle}>
                      {appMode === 'live' ? 'Receipt Breakdown' : 'Receipt Breakdown (Demo)'}
                    </Text>
                    <View style={styles.line}>
                      <Text style={styles.label}>Order Reference</Text>
                      <Text style={styles.val}>{tx.providerOrderId}</Text>
                    </View>
                    <View style={styles.line}>
                      <Text style={styles.label}>Payment Reference</Text>
                      <Text style={styles.val}>{tx.providerPaymentId}</Text>
                    </View>
                    <View style={styles.line}>
                      <Text style={styles.label}>Guest Service Fee</Text>
                      <Text style={styles.val}>₹0 (Included)</Text>
                    </View>
                    <View style={styles.line}>
                      <Text style={styles.label}>Escrow Status</Text>
                      <Text style={styles.val}>
                        {tx.settlementStatus === 'settled'
                          ? 'Released to Owner (+8h post check-out)'
                          : 'Held in Bistro & Bed Admin Account'}
                      </Text>
                    </View>
                    {tx.refundAmountPaise > 0 ? (
                      <View style={styles.line}>
                        <Text style={[styles.label, { color: SemanticColors.info }]}>
                          Refund ({tx.refundStatus})
                        </Text>
                        <Text style={[styles.val, { color: SemanticColors.info }]}>
                          {formatInrFromPaise(tx.refundAmountPaise)}
                        </Text>
                      </View>
                    ) : null}
                    <Button
                      title="View Booking Details"
                      size="sm"
                      variant="outline"
                      onPress={() =>
                        router.push({
                          pathname: '/(guest)/booking/[id]',
                          params: { id: tx.bookingId },
                        })
                      }
                      style={{ marginTop: 10 }}
                    />
                  </View>
                ) : (
                  <Text style={styles.tapHint}>Tap to view receipt details</Text>
                )}
              </Card>
            );
          })
        )}

        <SupportContactCard role="guest" title="Payment, Escrow & Refund Help" compact />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 12 },
  card: { padding: Spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { ...Typography.h3, color: BrandColors.deepNavy },
  date: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  amount: { ...Typography.h3, color: BrandColors.deepNavy },
  tapHint: { ...Typography.caption, color: BrandColors.warmGoldDark, marginTop: 8 },
  receiptBox: { marginTop: 4 },
  receiptTitle: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginBottom: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  label: { ...Typography.caption, color: SemanticColors.textSecondary },
  val: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '600' },
});

