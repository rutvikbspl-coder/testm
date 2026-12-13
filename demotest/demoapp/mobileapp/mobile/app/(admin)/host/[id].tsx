import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Badge,
  Card,
  DemoBanner,
  Divider,
  ScreenWrapper,
} from '../../../src/components/UI';
import { ListingImage } from '../../../src/components/ListingImage';
import { IdentityProofCard } from '../../../src/components/IdentityProofCard';
import { roamverlyApi } from '../../../src/services/api';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { AdminHostSummary, buildAdminHostsList } from '../../../src/utils/adminHosts';
import {
  formatDateTime,
  formatInrFromPaise,
  getPaymentStatusMeta,
  getSettlementStatusMeta,
} from '../../../src/utils/format';

export default function AdminHostProfileDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { appMode, adminHosts, apartments, bookings, payments, reviews, currentUser, logout } =
    useAppState();

  const [directHost, setDirectHost] = useState<AdminHostSummary | null>(null);

  const hosts = useMemo(
    () =>
      appMode === 'live' && adminHosts.length > 0
        ? adminHosts
        : buildAdminHostsList({
            apartments,
            bookings,
            payments,
            reviews,
            currentUser,
          }),
    [appMode, adminHosts, apartments, bookings, payments, reviews, currentUser]
  );

  const cachedHost = hosts.find((h) => h.hostId === id);

  useEffect(() => {
    if (cachedHost || appMode !== 'live' || !id || !/^[a-f\d]{24}$/i.test(id)) return;
    let active = true;
    void roamverlyApi
      .getAdminHostDetails(id)
      .then(({ data }) => {
        if (!active || !data?.hostProfile) return;
        const hp = data.hostProfile;
        const u = hp.userId || {};
        const pays = Array.isArray(data.payments) ? data.payments : [];
        const captured = pays.filter((p: Record<string, any>) => p.status === 'captured');
        const hpName = u.name || 'Owner';
        setDirectHost({
          hostId: String(hp._id),
          hostName: hpName,
          initials:
            hpName
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((s: string) => s[0]?.toUpperCase() || '')
              .join('') || 'BB',
          businessName: hp.businessName || `${hpName} Residences`,
          bio: hp.bio || '',
          address: hp.address || '',
          contactPhone: hp.contactPhone || u.phone || '',
          contactEmail: u.email || '',
          verificationStatus: hp.verificationStatus || 'verified',
          payoutReady: Boolean(hp.payoutReady),
          payoutBankLabel: hp.payoutBankLabel || '',
          routeAccountId: hp.routeAccountId || '',
          panNumber: hp.panNumber || 'VERIFIED_ON_FILE',
          aadhaarLast4: hp.aadhaarLast4 || u.kycVerification?.idNumberMasked?.slice(-4) || '0000',
          aadhaarDocName: hp.aadhaarDocName || u.kycVerification?.documentFileName || 'ID_Proof',
          aadhaarDocUrl: hp.aadhaarDocUrl || u.kycVerification?.documentUrl || '',
          propertyDocName: hp.propertyDocName || 'Property_Ownership_Doc.pdf',
          propertyDocUrl: hp.propertyDocUrl || '',
          avatarUrl: u.avatarUrl || '',
          userKyc: u.kycVerification || null,
          gstin: hp.gstin,
          ifscCode: hp.ifscCode || 'VERIFIED',
          accountNumberMasked: hp.accountNumberMasked || '••••',
          rating: hp.rating || 5.0,
          reviewCount: Array.isArray(data.reviews) ? data.reviews.length : hp.reviewCount || 0,
          responseRate: hp.responseRate || 98,
          joinedYear: hp.joinedYear || 2026,
          listings: [],
          bookings: Array.isArray(data.bookings)
            ? data.bookings.map((b: Record<string, any>) => ({
                id: String(b._id),
                reference: b.reference || '',
                apartmentId: String(b.apartmentId || ''),
                apartmentTitle: 'Listed Property',
                apartmentCity: '',
                apartmentImage: '',
                guestId: String(b.guestUserId?._id || b.guestUserId || ''),
                guestName: b.guestSnapshot?.name || b.guestUserId?.name || 'Guest',
                guestEmail: b.guestSnapshot?.email || b.guestUserId?.email || '',
                guestPhone: b.guestSnapshot?.phone || b.guestUserId?.phone || '',
                guestCity: b.guestUserId?.city || '',
                guestAvatarUrl: b.guestUserId?.avatarUrl || '',
                guestKyc: b.guestUserId?.kycVerification,
                hostId: String(hp._id),
                hostName: hpName,
                checkInDate: b.checkInDate || '',
                checkOutDate: b.checkOutDate || '',
                nights: Number(b.nights || 1),
                adults: Number(b.adults || 1),
                children: Number(b.children || 0),
                bookingMode: b.bookingMode || 'instant',
                status: b.status || 'confirmed',
                paymentStatus: b.paymentStatus || 'captured',
                refundStatus: b.refundStatus || 'none',
                settlementStatus: b.settlementStatus || 'held',
                grossAmountPaise: Number(b.grossAmountPaise || 0),
                nightlySubtotalPaise: Number(b.nightlySubtotalPaise || 0),
                cleaningFeePaise: Number(b.cleaningFeePaise || 0),
                discountPaise: Number(b.discountPaise || 0),
                guestServiceFeePaise: Number(b.guestServiceFeePaise || 0),
                commissionPaise: Number(b.commissionPaise || 0),
                gatewayFeePaise: Number(b.gatewayFeePaise || 0),
                hostPayablePaise: Number(b.hostPayablePaise || 0),
                refundAmountPaise: Number(b.refundAmountPaise || 0),
                cancellationPolicySnapshot: b.cancellationPolicySnapshot || 'Flexible',
                createdAt: b.createdAt || new Date().toISOString(),
                reviewed: Boolean(b.reviewed),
              }))
            : [],
          reviews: [],
          payments: pays.map((p: Record<string, any>) => ({
            id: String(p._id),
            bookingId: String(p.bookingId),
            bookingReference: p.bookingReference || '',
            guestId: String(p.guestUserId || ''),
            guestName: 'Guest',
            hostId: String(hp._id),
            hostName: hpName,
            method: p.method || 'UPI',
            status: p.status || 'captured',
            grossAmountPaise: Number(p.grossAmountPaise || 0),
            commissionPaise: Number(p.commissionPaise || 0),
            gatewayFeePaise: Number(p.gatewayFeePaise || 0),
            hostPayablePaise: Number(p.hostPayablePaise || 0),
            refundAmountPaise: Number(p.refundAmountPaise || 0),
            refundStatus: p.refundStatus || 'none',
            settlementStatus: p.settlementStatus || 'held',
            releaseEligibilityLabel: p.settlementStatus === 'settled' ? 'Settled' : 'Held +8h',
            providerOrderId: p.providerOrderId || '',
            providerPaymentId: p.providerPaymentId || '',
            createdAt: p.createdAt || new Date().toISOString(),
            isDemo: Boolean(p.isDemo),
          })),
          publishedCount: Array.isArray(data.apartments)
            ? data.apartments.filter((a: Record<string, any>) => a.status === 'published').length
            : 0,
          activeStaysCount: Array.isArray(data.bookings)
            ? data.bookings.filter((b: Record<string, any>) =>
                ['confirmed', 'checked_in'].includes(b.status)
              ).length
            : 0,
          grossCapturedPaise: captured.reduce((s: number, p: any) => s + Number(p.grossAmountPaise || 0), 0),
          commissionPaise: captured.reduce((s: number, p: any) => s + Number(p.commissionPaise || 0), 0),
          heldEscrowGrossPaise: captured
            .filter((p: any) => p.settlementStatus !== 'settled')
            .reduce((s: number, p: any) => s + Number(p.grossAmountPaise || 0), 0),
          settledNetPaise: captured
            .filter((p: any) => p.settlementStatus === 'settled')
            .reduce((s: number, p: any) => s + Number(p.hostPayablePaise || 0), 0),
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [cachedHost, appMode, id]);

  const host = cachedHost || directHost;

  if (!host) {
    return (
      <ScreenWrapper padded={false}>
        <AppHeader title="Owner Profile" onBack={() => router.back()} />
        <View style={{ padding: 20 }}>
          <Text style={styles.emptyText}>Owner profile not found.</Text>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="ADMIN • OWNER AUDIT (READ-ONLY)"
        note="KYC, Route payout & escrow breakdown — no mutations"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title={host.hostName}
        subtitle={`${host.businessName} • ${host.hostId}`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        <Card style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{host.initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Badge
                label={
                  host.verificationStatus === 'verified'
                    ? 'KYC & ROUTE VERIFIED'
                    : 'PENDING VERIFICATION'
                }
                icon="shield-checkmark-outline"
                bg="rgba(233,162,59,0.22)"
                fg={BrandColors.warmGold}
              />
              <Text style={styles.heroName}>{host.hostName}</Text>
              <Text style={styles.heroBiz}>{host.businessName}</Text>
              <Text style={styles.heroMeta}>
                ★ {host.rating.toFixed(2)} ({host.reviewCount} reviews) • {host.responseRate}% response • Joined {host.joinedYear}
              </Text>
            </View>
          </View>
          <Text style={styles.heroBio}>{host.bio}</Text>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Owner Identity & Contact (Admin Audit)</Text>
          <Row label="Owner ID" value={host.hostId} />
          <Row label="Email" value={host.contactEmail} />
          <Row label="Phone" value={host.contactPhone} />
          <Row label="Primary Address" value={host.address} />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>KYC Documents & Payout Route</Text>
          <Row label="Aadhaar Last 4" value={`XXXX-XXXX-${host.aadhaarLast4}`} />
          <Row label="PAN Number" value={host.panNumber} />
          {host.gstin ? <Row label="GSTIN" value={host.gstin} /> : null}
          <Row label="Property Proof" value={host.propertyDocName} />
          <Row label="Route Account ID" value={host.routeAccountId} />
          <Row label="Payout Bank" value={host.payoutBankLabel} />
          <Row label="IFSC / Account" value={`${host.ifscCode} • ${host.accountNumberMasked}`} />
          <Row label="Payout Ready" value={host.payoutReady ? 'Active (Auto +8h)' : 'Pending'} />
        </Card>

        <IdentityProofCard
          title="Owner Identity & Property Documents (Admin Audit)"
          subtitle="Tap any uploaded document photo to inspect full resolution."
          personName={host.hostName}
          avatarUrl={host.avatarUrl}
          kyc={host.userKyc}
          panNumber={host.panNumber}
          aadhaarLast4={host.aadhaarLast4}
          aadhaarDocUrl={host.aadhaarDocUrl}
          aadhaarDocName={host.aadhaarDocName}
          propertyDocUrl={host.propertyDocUrl}
          propertyDocName={host.propertyDocName}
          gstin={host.gstin}
        />

        {host.bookings.filter((b) => b.guestKyc).length > 0 ? (
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              Related Booking Guests KYC ({host.bookings.filter((b) => b.guestKyc).length})
            </Text>
            {host.bookings
              .filter((b) => b.guestKyc)
              .slice(0, 6)
              .map((b) => (
                <View key={b.id} style={{ marginTop: 8 }}>
                  <IdentityProofCard
                    title={`${b.reference} • ${b.guestName}`}
                    subtitle={b.guestEmail || b.guestPhone}
                    avatarUrl={b.guestAvatarUrl}
                    kyc={b.guestKyc}
                    compact
                  />
                </View>
              ))}
          </Card>
        ) : null}

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Escrow & Booking Ledger Summary</Text>
          <Row label="Total Bookings" value={`${host.bookings.length} (${host.activeStaysCount} checked in)`} />
          <Row label="Gross Captured" value={formatInrFromPaise(host.grossCapturedPaise)} />
          <Row label="Commission Retained" value={formatInrFromPaise(host.commissionPaise)} />
          <Row label="Held in Admin Escrow (8h)" value={formatInrFromPaise(host.heldEscrowGrossPaise)} />
          <Row label="Settled Net to Owner" value={formatInrFromPaise(host.settledNetPaise)} />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Properties & Units ({host.listings.length})</Text>
          {host.listings.length === 0 ? (
            <Text style={styles.emptyText}>No apartments listed by this owner yet.</Text>
          ) : (
            host.listings.map((apt, idx) => (
              <View key={apt.id} style={idx > 0 ? styles.listingBorder : styles.listingRow}>
                <ListingImage uri={apt.galleryImages[0]} style={styles.thumb} label={apt.city} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.aptTitle}>{apt.title}</Text>
                  <Text style={styles.aptMeta}>
                    {apt.neighborhood}, {apt.city} • {formatInrFromPaise(apt.nightlyRatePaise)}/nt
                  </Text>
                  <Text style={styles.aptMeta}>
                    {apt.units.length} unit(s) • Status: {apt.status.toUpperCase()} • ★ {apt.rating.toFixed(1)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Owner Transactions ({host.payments.length})</Text>
          {host.payments.length === 0 ? (
            <Text style={styles.emptyText}>No payment transactions recorded for this owner.</Text>
          ) : (
            host.payments.map((tx) => {
              const pMeta = getPaymentStatusMeta(tx.status);
              const sMeta = getSettlementStatusMeta(tx.settlementStatus);
              return (
                <TouchableOpacity
                  key={tx.id}
                  onPress={() =>
                    router.push({ pathname: '/(admin)/payment/[id]', params: { id: tx.id } })
                  }
                  style={styles.txRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txRef}>
                      {tx.bookingReference} • {tx.guestName}
                    </Text>
                    <Text style={styles.txMeta}>
                      {tx.method} • {formatDateTime(tx.createdAt)} • {pMeta.label} / {sMeta.label}
                    </Text>
                  </View>
                  <View style={styles.txRight}>
                    <Text style={styles.txAmt}>{formatInrFromPaise(tx.grossAmountPaise)}</Text>
                    <Ionicons name="chevron-forward" size={15} color={SemanticColors.textMuted} />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
          <Divider />
          <Text style={styles.readOnlyNote}>
            Read-Only Admin Audit: Owner verification edits, commission overrides, and manual payout triggers are disabled.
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
  emptyText: { ...Typography.body, color: SemanticColors.textSecondary },
  heroCard: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
    gap: 10,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: BrandColors.warmGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: BrandColors.white },
  heroName: { ...Typography.h1, color: BrandColors.white, marginTop: 4 },
  heroBiz: { ...Typography.caption, color: BrandColors.warmGold, fontWeight: '700' },
  heroMeta: { ...Typography.caption, color: '#CBD5E1', marginTop: 2 },
  heroBio: { ...Typography.caption, color: BrandColors.ivory, lineHeight: 18 },
  sectionCard: { gap: 6 },
  sectionTitle: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  rowLabel: { ...Typography.caption, color: SemanticColors.textSecondary },
  rowVal: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  listingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  listingBorder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  thumb: { width: 64, height: 54, borderRadius: Radii.sm },
  aptTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  aptMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 1 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  txRef: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  txMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 1 },
  txRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txAmt: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  readOnlyNote: { ...Typography.caption, color: SemanticColors.textMuted },
});

