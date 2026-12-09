import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Platform, StyleSheet } from 'react-native';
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
  StatusBanner,
} from '../../../src/components/UI';
import { roamverlyApi } from '../../../src/services/api';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { formatInrFromPaise } from '../../../src/utils/format';

const METHODS: ('UPI' | 'Card' | 'NetBanking')[] = ['UPI', 'Card', 'NetBanking'];

async function loadRazorpayWebScript(): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  const win = window as unknown as { Razorpay?: unknown };
  if (win.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function GuestPaymentCheckoutScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { appMode, currentUser, bookings, processRazorpayLive, simulateRazorpayPayment } =
    useAppState();
  const booking = bookings.find((b) => b.id === bookingId);

  const [method, setMethod] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [resultState, setResultState] = useState<'idle' | 'captured' | 'pending' | 'failed'>('idle');
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | undefined>();
  const [rzpMeta, setRzpMeta] = useState<{ mode?: string; razorpayConfigured?: boolean }>({});

  useEffect(() => {
    setMethod('UPI');
    setResultState(booking?.paymentStatus === 'captured' ? 'captured' : 'idle');
    setErrorMsg(undefined);
    if (appMode === 'live') {
      void roamverlyApi
        .getPaymentConfig()
        .then((res) => setRzpMeta(res.data || {}))
        .catch(() => undefined);
    }
  }, [bookingId, appMode]);

  if (!booking) {
    return (
      <ScreenWrapper padded={false}>
        <AppHeader title="Checkout" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>Booking not found.</Text>
      </ScreenWrapper>
    );
  }

  const isLiveDbBooking =
    appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(booking.id);

  const runRazorpayCheckout = async (outcome: 'captured' | 'pending' | 'failed') => {
    setErrorMsg(undefined);
    setProcessing(true);
    try {
      if (isLiveDbBooking && outcome === 'captured') {
        const orderRes = await roamverlyApi.createPaymentOrder(booking.id, method);
        const orderData = orderRes.data;
        if (orderData?.razorpayConfigured && Platform.OS === 'web') {
          const loaded = await loadRazorpayWebScript();
          const RazorpayCtor = (
            window as unknown as {
              Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
            }
          ).Razorpay;
          if (loaded && RazorpayCtor) {
            await new Promise<void>((resolve, reject) => {
              const rzp = new RazorpayCtor({
                key: orderData.keyId,
                amount: orderData.amountPaise,
                currency: orderData.currency || 'INR',
                name: 'Bistro & Bed',
                description: `${booking.apartmentTitle} (${booking.reference})`,
                order_id: orderData.orderId,
                prefill: {
                  name: currentUser?.name || booking.guestName,
                  email: currentUser?.email || booking.guestEmail,
                  contact: currentUser?.phone || booking.guestPhone,
                },
                theme: { color: '#14213D' },
                handler: async (resp: {
                  razorpay_order_id: string;
                  razorpay_payment_id: string;
                  razorpay_signature: string;
                }) => {
                  try {
                    await processRazorpayLive({
                      bookingId: booking.id,
                      method,
                      outcome: 'captured',
                      orderId: resp.razorpay_order_id,
                      paymentId: resp.razorpay_payment_id,
                      signature: resp.razorpay_signature,
                    });
                    resolve();
                  } catch (err) {
                    reject(err);
                  }
                },
                modal: {
                  ondismiss: () =>
                    reject(new Error('Checkout dismissed before completing payment.')),
                },
              });
              rzp.open();
            });
            setResultState('captured');
            return;
          }
        }

        await processRazorpayLive({
          bookingId: booking.id,
          method,
          outcome: 'captured',
          orderId: orderData?.orderId,
        });
        setResultState('captured');
        return;
      }

      if (isLiveDbBooking) {
        await processRazorpayLive({ bookingId: booking.id, method, outcome });
      } else {
        simulateRazorpayPayment(booking.id, method, outcome);
      }
      setResultState(outcome);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Razorpay test payment failed. Please retry.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel={isLiveDbBooking ? 'RAZORPAY TEST MODE (LIVE DB)' : 'RAZORPAY TEST DEMO'}
        note={
          rzpMeta.razorpayConfigured
            ? 'Live Razorpay Test Keys active'
            : 'Backend Razorpay Test Adapter • Persisted in MongoDB when signed in'
        }
      />
      <AppHeader
        title="Bistro & Bed Checkout"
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
                label={
                  isLiveDbBooking
                    ? rzpMeta.razorpayConfigured
                      ? 'RAZORPAY TEST GATEWAY • LIVE KEYS'
                      : 'RAZORPAY TEST MODE • LIVE MONGODB'
                    : 'RAZORPAY TEST MODE • DEMO ADAPTER'
                }
                bg={BrandColors.warmGoldSoft}
                fg={BrandColors.warmGoldDark}
              />
              <Text style={styles.amountTitle}>{formatInrFromPaise(booking.grossAmountPaise)}</Text>
              <Text style={styles.aptLabel}>
                {booking.apartmentTitle} • {booking.nights} nights
              </Text>
              <Text style={styles.escrowHint}>
                Escrow Protection: Funds are held in the Bistro &amp; Bed Admin Account and released to the owner (net of platform fee) 8 hours after verified check-out.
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

            {errorMsg ? (
              <StatusBanner
                tone="danger"
                message={errorMsg}
                onDismiss={() => setErrorMsg(undefined)}
              />
            ) : null}

            <Card style={styles.simCard}>
              <Text style={styles.sectionLabel}>
                {isLiveDbBooking
                  ? 'Razorpay Test Checkout (MongoDB)'
                  : 'Simulate Gateway Outcome (Demo)'}
              </Text>
              <Button
                title={
                  isLiveDbBooking
                    ? `Pay ${formatInrFromPaise(booking.grossAmountPaise)} via Razorpay (${method})`
                    : `Simulate ${method} Payment Success`
                }
                variant="gold"
                icon="checkmark-done-outline"
                loading={processing}
                onPress={() => runRazorpayCheckout('captured')}
              />
              <Button
                title="Simulate Pending Webhook"
                variant="outline"
                icon="time-outline"
                disabled={processing}
                onPress={() => runRazorpayCheckout('pending')}
              />
              <Button
                title="Simulate Payment Failure & Retry"
                variant="danger"
                icon="close-circle-outline"
                disabled={processing}
                onPress={() => runRazorpayCheckout('failed')}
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

