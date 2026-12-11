import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { RoamverlyMark } from '../../../src/components/RoamverlyLogo';
import { SupportContactCard } from '../../../src/components/SupportContactCard';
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
import { getBrandLogoUrl, roamverlyApi } from '../../../src/services/api';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { formatFullDate, formatInrFromPaise } from '../../../src/utils/format';

const DEFAULT_METHOD = 'UPI' as const;

function sanitizeContactPhone(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '9845011223';
}

function resolveCheckoutLogoUrl(): string | undefined {
  const raw = getBrandLogoUrl();
  if (/^https:\/\//i.test(raw)) {
    return raw;
  }
  return undefined;
}

function buildNativeRazorpayHtml(opts: {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  orderId: string;
  image?: string;
  prefillName: string;
  prefillEmail: string;
  prefillContact: string;
  color: string;
}) {
  const config = JSON.stringify({
    key: opts.key,
    amount: opts.amount,
    currency: opts.currency,
    name: opts.name,
    description: opts.description,
    order_id: opts.orderId,
    ...(opts.image ? { image: opts.image } : {}),
    prefill: {
      name: opts.prefillName,
      email: opts.prefillEmail,
      contact: opts.prefillContact,
    },
    theme: { color: opts.color },
  });
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #ffffff; display: flex; align-items: center; justify-content: center; height: 100vh; color: #222222; }
    .box { text-align: center; padding: 24px; }
    .spin { width: 32px; height: 32px; border: 3px solid #EBEBEB; border-top-color: #FF385C; border-radius: 50%; animation: rzpSpin 0.8s linear infinite; margin: 0 auto 12px; }
    @keyframes rzpSpin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="box"><div class="spin"></div><div id="status">Opening Secure Checkout...</div></div>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <script>
    function postMsg(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }
    try {
      var opts = ${config};
      opts.handler = function(resp) {
        postMsg({ type: 'payment_success', data: resp });
      };
      opts.modal = {
        ondismiss: function() {
          postMsg({ type: 'payment_dismissed' });
        }
      };
      if (typeof Razorpay === 'undefined') {
        document.getElementById('status').innerText = 'Unable to open payment gateway.';
        postMsg({ type: 'payment_failed', error: 'Unable to open secure payment window.' });
      } else {
        var rzp = new Razorpay(opts);
        rzp.on('payment.failed', function(resp) {
          postMsg({ type: 'payment_failed', error: (resp && resp.error && resp.error.description) || 'Payment was declined. Please retry.' });
        });
        rzp.open();
      }
    } catch (err) {
      postMsg({ type: 'payment_failed', error: String(err && err.message ? err.message : err) });
    }
  </script>
</body>
</html>`;
}

async function loadRazorpayWebScript(): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  const win = window as unknown as { Razorpay?: unknown };
  if (win.Razorpay) return true;
  const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
  if (existing) existing.remove();
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (!settled) {
        settled = true;
        resolve(ok);
      }
    };
    const timer = setTimeout(() => done(false), 10000);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      clearTimeout(timer);
      done(Boolean((window as unknown as { Razorpay?: unknown }).Razorpay));
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove();
      done(false);
    };
    (document.head || document.body).appendChild(script);
  });
}

export default function GuestPaymentCheckoutScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { appMode, isAuthHydrating, currentUser, bookings, processRazorpayLive, simulateRazorpayPayment } =
    useAppState();
  const booking = bookings.find((b) => b.id === bookingId);

  const isAlreadyPaid = Boolean(
    booking &&
      (['captured', 'refunded', 'partially_refunded'].includes(booking.paymentStatus) ||
        ['confirmed', 'checked_in', 'checked_out', 'completed'].includes(booking.status))
  );

  const [resultState, setResultState] = useState<'idle' | 'captured' | 'pending' | 'failed'>('idle');
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | undefined>();
  const [nativeCheckoutHtml, setNativeCheckoutHtml] = useState<string | null>(null);
  const payLockRef = useRef(false);

  useEffect(() => {
    setResultState(isAlreadyPaid ? 'captured' : 'idle');
    setErrorMsg(undefined);
    payLockRef.current = false;
  }, [bookingId, isAlreadyPaid]);

  if (!booking) {
    return (
      <ScreenWrapper padded={false}>
        <AppHeader title="Checkout" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>
          {isAuthHydrating ? 'Loading booking details...' : 'Booking not found.'}
        </Text>
      </ScreenWrapper>
    );
  }

  const isLiveDbBooking =
    appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(booking.id);

  const runCheckout = async () => {
    if (payLockRef.current || processing || isAlreadyPaid) return;
    payLockRef.current = true;
    setErrorMsg(undefined);
    setProcessing(true);
    try {
      if (isLiveDbBooking) {
        const orderRes = await roamverlyApi.createPaymentOrder(booking.id, DEFAULT_METHOD);
        const orderData = orderRes.data;
        const logoUrl = resolveCheckoutLogoUrl();
        const contactPhone = sanitizeContactPhone(currentUser?.phone || booking.guestPhone);

        if (orderData?.razorpayConfigured) {
          if (Platform.OS !== 'web') {
            const html = buildNativeRazorpayHtml({
              key: orderData.keyId,
              amount: Math.round(orderData.amountPaise),
              currency: orderData.currency || 'INR',
              name: 'Bistro & Bed',
              description: `${booking.apartmentTitle} • ${booking.nights}N (${booking.reference})`,
              orderId: orderData.orderId,
              image: logoUrl,
              prefillName: currentUser?.name || booking.guestName,
              prefillEmail: currentUser?.email || booking.guestEmail,
              prefillContact: contactPhone,
              color: BrandColors.warmGold,
            });
            setNativeCheckoutHtml(html);
            return;
          }

          const loaded = await loadRazorpayWebScript();
          const RazorpayCtor = (
            window as unknown as {
              Razorpay?: new (opts: Record<string, unknown>) => {
                open: () => void;
                on: (evt: string, cb: (resp: any) => void) => void;
              };
            }
          ).Razorpay;
          if (!loaded || !RazorpayCtor) {
            throw new Error(
              'Unable to open the secure payment window right now. Please check your connection and try again.'
            );
          }

          await new Promise<void>((resolve, reject) => {
            try {
              const rzp = new RazorpayCtor({
                key: orderData.keyId,
                amount: Math.round(orderData.amountPaise),
                currency: orderData.currency || 'INR',
                name: 'Bistro & Bed',
                description: `${booking.apartmentTitle} • ${booking.nights}N (${booking.reference})`,
                ...(logoUrl ? { image: logoUrl } : {}),
                order_id: orderData.orderId,
                notes: {
                  company: 'Bistro & Bed Hospitality',
                  bookingReference: booking.reference,
                  escrow: 'Protected escrow (+8h post check-out payout)',
                },
                prefill: {
                  name: currentUser?.name || booking.guestName,
                  email: currentUser?.email || booking.guestEmail,
                  contact: contactPhone,
                },
                theme: { color: BrandColors.warmGold },
                handler: async (resp: {
                  razorpay_order_id: string;
                  razorpay_payment_id: string;
                  razorpay_signature: string;
                }) => {
                  try {
                    await processRazorpayLive({
                      bookingId: booking.id,
                      method: DEFAULT_METHOD,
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
                    reject(new Error('Payment window was closed before completion.')),
                },
              });
              if (typeof rzp.on === 'function') {
                rzp.on('payment.failed', (resp: any) => {
                  reject(
                    new Error(
                      resp?.error?.description || 'Payment was declined. Please try again.'
                    )
                  );
                });
              }
              rzp.open();
            } catch (openErr) {
              reject(openErr);
            }
          });
          setResultState('captured');
          return;
        }

        await processRazorpayLive({
          bookingId: booking.id,
          method: DEFAULT_METHOD,
          outcome: 'captured',
          orderId: orderData?.orderId,
        });
        setResultState('captured');
        return;
      }

      simulateRazorpayPayment(booking.id, DEFAULT_METHOD, 'captured');
      setResultState('captured');
    } catch (err: any) {
      const apiMsg = err?.response?.data?.error?.message;
      setErrorMsg(
        apiMsg ||
          (err instanceof Error ? err.message : 'Unable to start payment. Please try again.')
      );
    } finally {
      payLockRef.current = false;
      setProcessing(false);
    }
  };

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="SECURE CHECKOUT"
        note="Encrypted payment protected by Bistro & Bed Escrow"
      />
      <AppHeader
        title="Bistro & Bed Checkout"
        subtitle={`Ref ${booking.reference}`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {errorMsg ? (
          <StatusBanner
            tone="danger"
            message={errorMsg}
            onDismiss={() => setErrorMsg(undefined)}
          />
        ) : null}

        {resultState === 'captured' || isAlreadyPaid ? (
          <Card style={styles.successCard}>
            <View style={styles.centerIcon}>
              <Ionicons name="checkmark-circle" size={56} color={SemanticColors.success} />
            </View>
            <Text style={styles.resultTitle}>Booking Confirmed</Text>
            <Text style={styles.resultSub}>
              {formatInrFromPaise(booking.grossAmountPaise)} is safely held in your Bistro &amp; Bed Protected Account and releases to the host 8 hours after check-out. Your check-in guide is unlocked and no further payment is needed.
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
              <View style={styles.brandBanner}>
                <RoamverlyMark size={46} variant="navy" />
                <View style={{ flex: 1 }}>
                  <View style={styles.brandTitleRow}>
                    <Text style={styles.companyName}>Bistro &amp; Bed</Text>
                    <Badge
                      label="PROTECTED CHECKOUT"
                      bg={BrandColors.warmGoldSoft}
                      fg={BrandColors.warmGoldDark}
                    />
                  </View>
                  <Text style={styles.aptLabel} numberOfLines={2}>
                    {booking.apartmentTitle} • {booking.apartmentCity}
                  </Text>
                  <Text style={styles.stayDatesLabel}>
                    {formatFullDate(booking.checkInDate)} → {formatFullDate(booking.checkOutDate)} (
                    {booking.nights} {booking.nights === 1 ? 'night' : 'nights'})
                  </Text>
                </View>
              </View>

              <Divider />
              <Text style={styles.sectionLabel}>Price &amp; Stay Summary</Text>
              <View style={styles.breakRow}>
                <Text style={styles.breakLabel}>Stay Subtotal ({booking.nights} nights)</Text>
                <Text style={styles.breakVal}>
                  {formatInrFromPaise(booking.nightlySubtotalPaise)}
                </Text>
              </View>
              {booking.cleaningFeePaise > 0 ? (
                <View style={styles.breakRow}>
                  <Text style={styles.breakLabel}>Cleaning &amp; Turnover Fee</Text>
                  <Text style={styles.breakVal}>{formatInrFromPaise(booking.cleaningFeePaise)}</Text>
                </View>
              ) : null}
              {booking.discountPaise > 0 ? (
                <View style={styles.breakRow}>
                  <Text style={[styles.breakLabel, { color: SemanticColors.success }]}>
                    Stay / Promo Savings
                  </Text>
                  <Text style={[styles.breakVal, { color: SemanticColors.success }]}>
                    -{formatInrFromPaise(booking.discountPaise)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.breakRow}>
                <Text style={styles.breakTotalLabel}>Total Due Now</Text>
                <Text style={styles.breakTotalVal}>
                  {formatInrFromPaise(booking.grossAmountPaise)}
                </Text>
              </View>

              <View style={styles.escrowHintBox}>
                <Text style={styles.escrowStepTitle}>Payment &amp; Refund Protection</Text>
                <Text style={styles.escrowHint}>
                  • Held safely in Bistro &amp; Bed Escrow until 8 hours after check-out ({formatInrFromPaise(booking.hostPayablePaise)} net to host).
                </Text>
                <Text style={styles.escrowHint}>
                  • Cancellation policy: {booking.cancellationPolicySnapshot} (
                  {booking.cancellationPolicySnapshot === 'Flexible'
                    ? '100% auto refund'
                    : booking.cancellationPolicySnapshot === 'Moderate'
                    ? '50% auto refund'
                    : '0% auto refund'}
                  ) + host/support refund protection.
                </Text>
              </View>
            </Card>

            <Card style={styles.simCard}>
              <Button
                title={`Pay ${formatInrFromPaise(booking.grossAmountPaise)} Now`}
                variant="gold"
                icon="lock-closed-outline"
                loading={processing}
                onPress={() => void runCheckout()}
              />
            </Card>

            <SupportContactCard
              role="guest"
              bookingReference={booking.reference}
              title="Need Help With Payment or Refunds?"
              compact
            />
          </>
        )}
      </View>

      <Modal
        visible={Boolean(nativeCheckoutHtml)}
        animationType="slide"
        onRequestClose={() => {
          payLockRef.current = false;
          setNativeCheckoutHtml(null);
          setErrorMsg('Payment window was closed before completion.');
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: BrandColors.white }}>
          <AppHeader
            title="Secure Checkout"
            subtitle={`Bistro & Bed • ${booking.reference}`}
            onBack={() => {
              payLockRef.current = false;
              setNativeCheckoutHtml(null);
              setErrorMsg('Payment window was closed before completion.');
            }}
          />
          {nativeCheckoutHtml ? (
            <WebView
              originWhitelist={['*']}
              source={{ html: nativeCheckoutHtml, baseUrl: 'https://checkout.razorpay.com' }}
              javaScriptEnabled
              domStorageEnabled
              onMessage={async (event) => {
                try {
                  const msg = JSON.parse(event.nativeEvent.data || '{}');
                  if (msg.type === 'payment_success' && msg.data) {
                    setNativeCheckoutHtml(null);
                    setProcessing(true);
                    await processRazorpayLive({
                      bookingId: booking.id,
                      method: DEFAULT_METHOD,
                      outcome: 'captured',
                      orderId: msg.data.razorpay_order_id,
                      paymentId: msg.data.razorpay_payment_id,
                      signature: msg.data.razorpay_signature,
                    });
                    setResultState('captured');
                  } else if (msg.type === 'payment_dismissed') {
                    setNativeCheckoutHtml(null);
                    setErrorMsg('Payment window was closed before completion.');
                  } else if (msg.type === 'payment_failed') {
                    setNativeCheckoutHtml(null);
                    setErrorMsg(msg.error || 'Payment failed. Please retry.');
                  }
                } catch (err: any) {
                  setNativeCheckoutHtml(null);
                  setErrorMsg(
                    err?.response?.data?.error?.message ||
                      (err instanceof Error ? err.message : 'Unable to verify payment.')
                  );
                } finally {
                  payLockRef.current = false;
                  setProcessing(false);
                }
              }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: Spacing.md },
  brandBanner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  companyName: { ...Typography.h2, color: BrandColors.deepNavy },
  stayDatesLabel: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700', marginTop: 2 },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  breakLabel: { ...Typography.caption, color: SemanticColors.textSecondary },
  breakVal: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  breakTotalLabel: { ...Typography.bodySemi, color: BrandColors.deepNavy, marginTop: 4 },
  breakTotalVal: { ...Typography.h2, color: BrandColors.deepNavy, marginTop: 2 },
  escrowHintBox: {
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    padding: 10,
    borderRadius: Radii.md,
    marginTop: 10,
    gap: 4,
  },
  escrowStepTitle: { fontSize: 12, fontWeight: '800', color: BrandColors.deepNavy },
  amountTitle: { ...Typography.hero, color: BrandColors.deepNavy, marginTop: Spacing.md },
  aptLabel: { ...Typography.body, color: SemanticColors.textSecondary, marginTop: 2 },
  escrowHint: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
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

