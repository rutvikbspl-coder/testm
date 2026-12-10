import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Switch, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StayDateRangePicker } from '../../../src/components/StayDateRangePicker';
import {
  AccountRequiredGate,
  AppHeader,
  Button,
  Card,
  DemoBanner,
  Divider,
  InputField,
  ScreenWrapper,
  Stepper,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import {
  addDaysIso,
  calculateStayQuote,
  formatInrFromPaise,
  getEachStayDate,
  getUnitBaseNightlyRatePaise,
  isApartmentDateUnavailable,
  isValidIsoDateRange,
} from '../../../src/utils/format';
import {
  getPropertyBookingCountForGuest,
  PRO_GUEST_DISCOUNT_PCT,
  PRO_GUEST_REQUIRED_BOOKINGS,
} from '../../../src/utils/loyalty';

export default function GuestBookingReviewScreen() {
  const {
    id,
    unitId: pUnitId,
    checkInDate: pIn,
    checkOutDate: pOut,
    adults: pAdults,
    children: pChildren,
  } = useLocalSearchParams<{
    id: string;
    unitId?: string;
    checkInDate?: string;
    checkOutDate?: string;
    adults?: string;
    children?: string;
  }>();

  const { apartments, bookings, currentUser, createBookingLive } = useAppState();
  const [submitting, setSubmitting] = useState(false);
  const apt = apartments.find((a) => a.id === id);

  const [selectedUnitId, setSelectedUnitId] = useState<string | undefined>(pUnitId);
  const [checkInDate, setCheckInDate] = useState(pIn || '2026-12-10');
  const [checkOutDate, setCheckOutDate] = useState(pOut || '2026-12-12');
  const [adults, setAdults] = useState(Number(pAdults) || 2);
  const [children, setChildren] = useState(Number(pChildren) || 0);
  const [specialRequests, setSpecialRequests] = useState('');
  const [promoCode, setPromoCode] = useState('ROAM500');
  const [policyAccepted, setPolicyAccepted] = useState(true);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    const firstActive = apt?.units.find((u) => u.status === 'active') || apt?.units[0];
    setSelectedUnitId(pUnitId || firstActive?.id);
    setCheckInDate(pIn || '2026-12-10');
    setCheckOutDate(pOut || '2026-12-12');
    setAdults(Number(pAdults) || 2);
    setChildren(Number(pChildren) || 0);
    setError(undefined);
  }, [id, pUnitId, pIn, pOut, pAdults, pChildren]);

  const datesValid = isValidIsoDateRange(checkInDate, checkOutDate);
  const stayDates = useMemo(
    () => (datesValid ? getEachStayDate(checkInDate, checkOutDate) : []),
    [checkInDate, checkOutDate, datesValid]
  );

  const blockedDates = useMemo(() => {
    if (!apt) return [];
    return stayDates.filter((d) => isApartmentDateUnavailable(apt, d, selectedUnitId));
  }, [apt, stayDates, selectedUnitId]);

  const propertyStayCount = useMemo(
    () =>
      apt
        ? getPropertyBookingCountForGuest(bookings, currentUser?.id, currentUser?.email, apt.id)
        : 0,
    [apt, bookings, currentUser]
  );
  const isProGuest = propertyStayCount >= PRO_GUEST_REQUIRED_BOOKINGS;
  const proGuestDiscountPct = isProGuest ? PRO_GUEST_DISCOUNT_PCT : 0;

  const quote = useMemo(() => {
    if (!apt) return null;
    const q = calculateStayQuote(
      apt,
      checkInDate,
      checkOutDate,
      promoCode,
      selectedUnitId,
      proGuestDiscountPct
    );
    const cleanPromo = promoCode.trim().toUpperCase();
    const promoValid = cleanPromo === 'ROAM500';
    return {
      nights: q.nights,
      nightlySubtotal: q.nightlySubtotalPaise,
      cleaning: q.cleaningFeePaise,
      discount: q.discountPaise,
      proGuestDiscount: q.proGuestDiscountPaise,
      total: q.totalPaise,
      hasCustomOrWeekendRate: q.hasCustomOrWeekendRate,
      cleanPromo,
      promoValid,
    };
  }, [apt, checkInDate, checkOutDate, promoCode, selectedUnitId, proGuestDiscountPct]);

  if (!apt || !quote) {
    return (
      <ScreenWrapper>
        <AppHeader title="Booking Summary" onBack={() => router.back()} />
        <Text style={{ padding: 20 }}>Listing not found.</Text>
      </ScreenWrapper>
    );
  }

  if (!currentUser) {
    return (
      <ScreenWrapper padded={false}>
        <AppHeader title="Booking Summary" onBack={() => router.back()} />
        <AccountRequiredGate
          title="Account Required to Book"
          message="Please create an account or sign in before reserving a property."
          redirectPath={`/(guest)/listing/${apt.id}`}
        />
      </ScreenWrapper>
    );
  }

  const handleConfirm = async () => {
    if (!datesValid) {
      setError('Enter valid YYYY-MM-DD dates with Check-out after Check-in.');
      return;
    }
    if (quote.nights < apt.minNights) {
      setError(`Minimum stay for this apartment is ${apt.minNights} night(s).`);
      return;
    }
    if (quote.nights > apt.maxNights) {
      setError(`Maximum stay for this apartment is ${apt.maxNights} nights.`);
      return;
    }
    if (blockedDates.length > 0) {
      setError(`Selected dates include unavailable day(s): ${blockedDates.join(', ')}.`);
      return;
    }
    if (adults + children > apt.maxGuests) {
      setError(`This apartment supports up to ${apt.maxGuests} guests.`);
      return;
    }
    if (!policyAccepted) {
      setError('Please acknowledge the house rules and cancellation policy.');
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      const created = await createBookingLive({
        apartmentId: apt.id,
        unitId: selectedUnitId,
        checkInDate: checkInDate.trim(),
        checkOutDate: checkOutDate.trim(),
        adults,
        children,
        specialRequests,
        promoCode,
      });

      if (created.bookingMode === 'instant') {
        router.replace({ pathname: '/(guest)/payment/[bookingId]', params: { bookingId: created.id } });
      } else {
        router.replace({ pathname: '/(guest)/booking/[id]', params: { id: created.id } });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create booking. Please check dates and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenWrapper
      padded={false}
      keyboardAvoid
      footer={
        <Button
          title={
            apt.instantBook
              ? `Proceed to Pay ${formatInrFromPaise(quote.total)}`
              : 'Submit Request to Owner'
          }
          variant="gold"
          size="lg"
          loading={submitting}
          onPress={handleConfirm}
        />
      }
    >
      <DemoBanner roleLabel="BOOKING QUOTE" note="Atomic hold & server-calculated quote preview" />
      <AppHeader
        title="Booking Summary"
        subtitle={`${apt.title} • ${apt.unitCategoryLabel}`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Dates & Guests</Text>
          <StayDateRangePicker
            label="Tap to Change Check-in & Check-out"
            checkInDate={checkInDate}
            checkOutDate={checkOutDate}
            apartment={apt}
            unitId={selectedUnitId}
            onChangeRange={(nextIn, nextOut) => {
              setCheckInDate(nextIn);
              setCheckOutDate(nextOut);
              setError(undefined);
            }}
          />
          <View style={styles.presetRow}>
            {[2, 3, 7].map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => {
                  setCheckOutDate(addDaysIso(checkInDate, n));
                  setError(undefined);
                }}
                style={[styles.presetChip, quote.nights === n && styles.presetChipActive]}
              >
                <Text style={[styles.presetText, quote.nights === n && styles.presetTextActive]}>
                  {n} Nights{n >= 7 ? ` (-${apt.longStayDiscountPct}%)` : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {blockedDates.length > 0 ? (
            <Text style={styles.errorText}>
              Unavailable date(s) in owner calendar: {blockedDates.join(', ')}
            </Text>
          ) : null}
          <Stepper label="Adults" value={adults} min={1} max={apt.maxGuests} onChange={setAdults} />
          <Stepper label="Children" value={children} min={0} max={4} onChange={setChildren} />
          {apt.units.length > 0 ? (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.unitLabel}>Preferred Room / Unit</Text>
              <View style={styles.presetRow}>
                {apt.units.map((u) => {
                  const active = selectedUnitId === u.id;
                  const disabled = u.status !== 'active';
                  const uRate = getUnitBaseNightlyRatePaise(apt, u.id);
                  return (
                    <TouchableOpacity
                      key={u.id}
                      disabled={disabled}
                      onPress={() => setSelectedUnitId(u.id)}
                      style={[
                        styles.presetChip,
                        active && styles.presetChipActive,
                        disabled && { opacity: 0.45 },
                      ]}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {u.unitCode} • {formatInrFromPaise(uRate)}/nt{disabled ? ' (Maint.)' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Special Requests & Promo</Text>
          <InputField
            label="Special Requests (optional)"
            placeholder="e.g., Early bag drop or ground-floor preference"
            value={specialRequests}
            onChangeText={setSpecialRequests}
          />
          <InputField
            label="Promo Code (Try ROAM500)"
            value={promoCode}
            onChangeText={setPromoCode}
            autoCapitalize="characters"
            rightSlot={
              <TouchableOpacity
                onPress={() => setPromoCode(quote.cleanPromo === 'ROAM500' ? '' : 'ROAM500')}
              >
                <Text style={styles.promoAction}>
                  {quote.cleanPromo === 'ROAM500' ? 'Clear' : 'Apply ROAM500'}
                </Text>
              </TouchableOpacity>
            }
          />
          {quote.cleanPromo ? (
            <Text
              style={[
                styles.promoStatus,
                { color: quote.promoValid ? SemanticColors.success : SemanticColors.danger },
              ]}
            >
              {quote.promoValid
                ? '✓ ROAM500 applied (-₹500 off)'
                : 'Promo code not recognized (try ROAM500)'}
            </Text>
          ) : null}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Price Breakdown</Text>
          <View style={styles.lineRow}>
            <Text style={styles.lineLabel}>
              {quote.hasCustomOrWeekendRate
                ? `${quote.nights} nights (includes custom/weekend rates)`
                : `${formatInrFromPaise(apt.nightlyRatePaise)} × ${quote.nights} nights`}
            </Text>
            <Text style={styles.lineVal}>{formatInrFromPaise(quote.nightlySubtotal)}</Text>
          </View>
          <View style={styles.lineRow}>
            <Text style={styles.lineLabel}>Cleaning fee</Text>
            <Text style={styles.lineVal}>{formatInrFromPaise(quote.cleaning)}</Text>
          </View>
          {isProGuest ? (
            <View style={styles.proBenefitBanner}>
              <Text style={styles.proBenefitTitle}>
                Pro Guest Perk Active ({propertyStayCount} stays here)
              </Text>
              <Text style={styles.proBenefitSub}>
                Automatic {PRO_GUEST_DISCOUNT_PCT}% repeat-stay savings applied below!
              </Text>
            </View>
          ) : null}
          {quote.discount > 0 ? (
            <>
              {quote.discount - quote.proGuestDiscount > 0 ? (
                <View style={styles.lineRow}>
                  <Text style={[styles.lineLabel, { color: SemanticColors.success }]}>
                    Promo / Long-stay discount
                  </Text>
                  <Text style={[styles.lineVal, { color: SemanticColors.success }]}>
                    -{formatInrFromPaise(quote.discount - quote.proGuestDiscount)}
                  </Text>
                </View>
              ) : null}
              {quote.proGuestDiscount > 0 ? (
                <View style={styles.lineRow}>
                  <Text style={[styles.lineLabel, { color: SemanticColors.success }]}>
                    Pro Guest Loyalty ({PRO_GUEST_DISCOUNT_PCT}% off)
                  </Text>
                  <Text style={[styles.lineVal, { color: SemanticColors.success }]}>
                    -{formatInrFromPaise(quote.proGuestDiscount)}
                  </Text>
                </View>
              ) : null}
            </>
          ) : null}
          <Divider />
          <View style={styles.lineRow}>
            <Text style={styles.totalLabel}>Total Payable (INR)</Text>
            <Text style={styles.totalVal}>{formatInrFromPaise(quote.total)}</Text>
          </View>
          <Text style={styles.modeHint}>
            {apt.instantBook
              ? 'Instant Booking & Admin Escrow: Your payment is held safely in the Bistro & Bed Admin Account and released to the owner 8h after check-out.'
              : 'Request to Book: Dates held for owner approval before payment into Bistro & Bed Admin Escrow.'}
          </Text>
        </Card>

        <Card style={styles.card}>
          <TouchableOpacity
            onPress={() => setPolicyAccepted((v) => !v)}
            style={styles.policyRow}
          >
            <Switch
              value={policyAccepted}
              onValueChange={setPolicyAccepted}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
            <Text style={styles.policyText}>
              I accept the {apt.cancellationPolicy} cancellation policy, check-in ({apt.checkInTime}) /
              check-out ({apt.checkOutTime}) timings, and house rules.
            </Text>
          </TouchableOpacity>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </Card>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: Spacing.md },
  card: { gap: 4 },
  sectionTitle: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  presetChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  presetText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  presetTextActive: { color: BrandColors.white },
  unitLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginBottom: 6 },
  promoAction: { fontSize: 12, fontWeight: '700', color: BrandColors.warmGoldDark },
  promoStatus: { ...Typography.caption, fontWeight: '700', marginTop: -6, marginBottom: 4 },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  lineLabel: { ...Typography.body, color: SemanticColors.textSecondary },
  lineVal: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  totalLabel: { ...Typography.h3, color: BrandColors.deepNavy },
  totalVal: { ...Typography.h2, color: BrandColors.deepNavy },
  modeHint: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
    marginTop: 8,
    backgroundColor: SemanticColors.background,
    padding: 10,
    borderRadius: Radii.sm,
  },
  policyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  policyText: { ...Typography.caption, color: BrandColors.charcoal, flex: 1, lineHeight: 18 },
  proBenefitBanner: {
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    borderRadius: Radii.sm,
    padding: 10,
    marginVertical: 6,
  },
  proBenefitTitle: { fontSize: 12, fontWeight: '800', color: BrandColors.deepNavy },
  proBenefitSub: { ...Typography.caption, color: BrandColors.warmGoldDark, marginTop: 2 },
  errorText: { ...Typography.caption, color: SemanticColors.danger, marginTop: 6 },
});

