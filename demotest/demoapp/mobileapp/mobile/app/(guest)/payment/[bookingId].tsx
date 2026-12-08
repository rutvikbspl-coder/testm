import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  ScreenWrapper,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { formatInrFromPaise } from '../../../src/utils/format';

const METHODS: ('UPI' | 'Card' | 'NetBanking')[] = ['UPI', 'Card', 'NetBanking'];

export default function GuestPaymentCheckoutScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { bookings, simulateRazorpayPayment } = useAppState();
  const booking = bookings.find((b) => b.id === bookingId);

  const [method, setMethod] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [resultState, setResultState] = useState<'idle' | 'captured' | 'pending' | 'failed'>('idle');

  useEffect(() => {
    setMethod('UPI');
    setResultState(booking?.paymentStatus === 'captured' ? 'captured' : 'idle');
  }, [bookingId]);

  if (!booking) {
    return (
      <ScreenWrapper>
        <AppHeader title="Checkout" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>Booking not found.</Text>
      </ScreenWrapper>
    );
  }

  const runSimulation = (outcome: 'captured' | 'pending' | 'failed') => {
    simulateRazorpayPayment(booking.id, method, outcome);
    setResultState(outcome);
  };

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="RAZORPAY TEST DEMO"
        note="Mock payment gateway — zero real funds moved"
      />
      <AppHeader
        title="Roamverly Checkout"
        subtitle={`Ref ${booking.reference}`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {resultState === 'captured' ? (
          <Card style={styles.successCard}>
            <View style={styles.centerIcon}>
              <Ionicons name="checkmark-circle" size={56} color={SemanticColors.success} />
            </View>
            <Text style={styles.resultTitle}>Verified Booking Confirmed</Text>
            <Text style={styles.resultSub}>
              {formatInrFromPaise(booking.grossAmountPaise)} captured via Razorpay Demo {method} and held safely in the Roamverly Admin Escrow Account until 8h after check-out.
              Your check-in guide is now unlocked!
            </Text>
            <Button
              title="Open Booking & Check-in Guide"
              variant="primary"
              onPress={() =>
                router.replace({ pathname: '/(guest)/booking/[id]', params: { id: booking.id } })
              }
              style={{ marginTop: 14 }}
            />
            <Button
              title="View Payment Receipt"
              variant="outline"
              onPress={() => router.replace('/(guest)/payments')}
              style={{ marginTop: 8 }}
            />
          </Card>
        ) : (
          <>
            <Card>
              <Badge
                label="RAZORPAY TEST MODE • DEMO ADAPTER"
                bg={BrandColors.warmGoldSoft}
                fg={BrandColors.warmGoldDark}
              />
              <Text style={styles.amountTitle}>{formatInrFromPaise(booking.grossAmountPaise)}</Text>
              <Text style={styles.aptLabel}>
                {booking.apartmentTitle} • {booking.nights} nights
              </Text>
              <Text style={styles.escrowHint}>
                Escrow Protection: Funds are held in the Roamverly Admin Account and released to your host (net of platform fee) 8 hours after verified check-out.
              </Text>
              <Divider />
              <Text style={styles.sectionLabel}>Select Payment Method</Text>
              <View style={styles.methodRow}>
                {METHODS.map((m) => {
                  const active = method === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setMethod(m)}
                      style={[styles.methodChip, active && styles.methodChipActive]}
                    >
                      <Text style={[styles.methodText, active && styles.methodTextActive]}>{m}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {resultState === 'failed' ? (
                <View style={styles.alertBoxDanger}>
                  <Text style={styles.alertTextDanger}>
                    Simulated payment failure! Inventory hold remains active briefly so you can retry safely.
                  </Text>
                </View>
              ) : null}

              {resultState === 'pending' ? (
                <View style={styles.alertBoxWarn}>
                  <Text style={styles.alertTextWarn}>
                    Payment pending webhook verification. You can complete capture below.
                  </Text>
                </View>
              ) : null}
            </Card>

            <Card style={styles.simCard}>
              <Text style={styles.sectionLabel}>Simulate Gateway Outcome (Demo)</Text>
              <Button
                title={`Simulate ${method} Payment Success`}
                variant="gold"
                icon="checkmark-done-outline"
                onPress={() => runSimulation('captured')}
              />
              <Button
                title="Simulate Pending Webhook"
                variant="outline"
                icon="time-outline"
                onPress={() => runSimulation('pending')}
              />
              <Button
                title="Simulate Payment Failure & Retry"
                variant="danger"
                icon="close-circle-outline"
                onPress={() => runSimulation('failed')}
              />
            </Card>
          </>
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: Spacing.md },
  amountTitle: { ...Typography.hero, color: BrandColors.deepNavy, marginTop: Spacing.md },
  aptLabel: { ...Typography.body, color: SemanticColors.textSecondary, marginTop: 2 },
  escrowHint: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    backgroundColor: BrandColors.ivory,
    padding: 8,
    borderRadius: Radii.sm,
    marginTop: 8,
  },
  sectionLabel: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 10 },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodChip: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    alignItems: 'center',
    backgroundColor: BrandColors.white,
  },
  methodChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  methodText: { fontWeight: '700', color: BrandColors.deepNavy },
  methodTextActive: { color: BrandColors.warmGold },
  simCard: { gap: 10 },
  successCard: { alignItems: 'stretch', paddingVertical: Spacing.xl },
  centerIcon: { alignItems: 'center', marginBottom: Spacing.md },
  resultTitle: { ...Typography.h1, color: BrandColors.deepNavy, textAlign: 'center' },
  resultSub: {
    ...Typography.body,
    color: SemanticColors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  alertBoxDanger: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.dangerSoft,
  },
  alertTextDanger: { ...Typography.caption, color: SemanticColors.danger },
  alertBoxWarn: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.warningSoft,
  },
  alertTextWarn: { ...Typography.caption, color: SemanticColors.warning },
});

