import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Badge,
  Card,
  DemoBanner,
  EmptyState,
  InputField,
  ScreenWrapper,
} from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import {
  formatDateTime,
  formatInrFromPaise,
  getPaymentStatusMeta,
  getSettlementStatusMeta,
} from '../../src/utils/format';

type AdminFilter = 'all' | 'captured' | 'pending' | 'failed' | 'refunded';
type SettlementFilter = 'all' | 'held' | 'settled';

export default function AdminPaymentsOverviewScreen() {
  const { payments, reviews, confirmAction, logout } = useAppState();
  const flaggedReviewCount = reviews.filter((r) => r.reported).length;
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [settlementFilter, setSettlementFilter] = useState<SettlementFilter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const c: Record<AdminFilter, number> = {
      all: payments.length,
      captured: 0,
      pending: 0,
      failed: 0,
      refunded: 0,
    };
    for (const p of payments) {
      if (p.status === 'captured') c.captured += 1;
      else if (p.status === 'pending' || p.status === 'created') c.pending += 1;
      else if (p.status === 'failed') c.failed += 1;
      else if (p.status === 'refunded' || p.status === 'partially_refunded') c.refunded += 1;
    }
    return c;
  }, [payments]);

  const metrics = useMemo(() => {
    const captured = payments.filter((p) => p.status === 'captured');
    const collections = captured.reduce((s, p) => s + p.grossAmountPaise, 0);
    const commission = captured.reduce((s, p) => s + p.commissionPaise, 0);
    const adminEscrowGross = captured
      .filter((p) => p.settlementStatus !== 'settled')
      .reduce((s, p) => s + p.grossAmountPaise, 0);
    const hostSettledNet = captured
      .filter((p) => p.settlementStatus === 'settled')
      .reduce((s, p) => s + p.hostPayablePaise, 0);
    const refunded = payments.reduce((s, p) => s + p.refundAmountPaise, 0);
    return { collections, commission, adminEscrowGross, hostSettledNet, refunded };
  }, [payments]);

  const filtered = useMemo(() => {
    return payments
      .filter((p) => {
        if (filter === 'all') return true;
        if (filter === 'pending') return p.status === 'pending' || p.status === 'created';
        if (filter === 'refunded') return p.status === 'refunded' || p.status === 'partially_refunded';
        return p.status === filter;
      })
      .filter((p) => {
        if (settlementFilter === 'all') return true;
        if (settlementFilter === 'held') return p.settlementStatus !== 'settled';
        return p.settlementStatus === 'settled';
      })
      .filter((p) => {
        if (!query.trim()) return true;
        return `${p.bookingReference} ${p.guestName} ${p.hostName} ${p.providerPaymentId} ${p.method}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      });
  }, [payments, filter, settlementFilter, query]);

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="ADMIN • READ-ONLY ESCROW VIEWER"
        note="Guest Paid → Admin Escrow Hold → Checkout + 8h → Owner Net"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="Admin Escrow & Payments"
        subtitle="Read-Only • Direct Admin Hold & 8h Owner Settlement"
        rightAction={
          <TouchableOpacity
            onPress={() => {
              void confirmAction({
                title: 'Sign Out',
                message: 'Sign out of the Bistro & Bed Admin console?',
                confirmText: 'Sign Out',
                tone: 'danger',
                onConfirm: () => {
                  logout();
                  router.replace('/(auth)/welcome');
                },
              });
            }}
            style={styles.logoutBtn}
          >
            <Ionicons name="log-out-outline" size={18} color={BrandColors.deepNavy} />
          </TouchableOpacity>
        }
      />

      <View style={styles.wrap}>
        <View style={styles.modeSwitchRow}>
          <View style={[styles.modePill, styles.modePillActive]}>
            <Text style={[styles.modePillText, styles.modePillTextActive]}>Escrow Payments</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.replace('/(admin)/reviews')}
            style={styles.modePill}
          >
            <Text style={styles.modePillText}>
              Reviews ({reviews.length}
              {flaggedReviewCount > 0 ? ` • ${flaggedReviewCount}` : ''})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.replace('/(admin)/hosts')}
            style={styles.modePill}
          >
            <Text style={styles.modePillText}>Owner Profiles</Text>
          </TouchableOpacity>
        </View>

        <Card style={styles.lockBanner}>
          <View style={styles.lockRow}>
            <Ionicons name="shield-checkmark" size={18} color={BrandColors.warmGold} />
            <Text style={styles.lockText}>
              Escrow Model (Read-Only): Guest payments land directly in the Admin Account, stay held until 8h after verified check-out, then net payout (Gross − Commission Fee) credits to the Owner Account.
            </Text>
          </View>
        </Card>

        <View style={styles.kpiGrid}>
          <Card
            onPress={() => {
              setFilter('captured');
              setSettlementFilter('held');
            }}
            style={styles.kpiCard}
          >
            <Text style={styles.kpiLabel}>Held in Admin Account</Text>
            <Text style={[styles.kpiVal, { color: BrandColors.warmGoldDark }]}>
              {formatInrFromPaise(metrics.adminEscrowGross)}
            </Text>
          </Card>
          <Card
            onPress={() => {
              setFilter('captured');
              setSettlementFilter('all');
            }}
            style={styles.kpiCard}
          >
            <Text style={styles.kpiLabel}>Commission Retained</Text>
            <Text style={styles.kpiVal}>{formatInrFromPaise(metrics.commission)}</Text>
          </Card>
          <Card
            onPress={() => {
              setFilter('captured');
              setSettlementFilter('settled');
            }}
            style={styles.kpiCard}
          >
            <Text style={styles.kpiLabel}>Released to Owner (+8h)</Text>
            <Text style={[styles.kpiVal, { color: SemanticColors.success }]}>
              {formatInrFromPaise(metrics.hostSettledNet)}
            </Text>
          </Card>
          <Card
            onPress={() => {
              setFilter('all');
              setSettlementFilter('all');
            }}
            style={styles.kpiCard}
          >
            <Text style={styles.kpiLabel}>Total Captured / Refunds</Text>
            <Text style={styles.kpiVal}>
              {formatInrFromPaise(metrics.collections)} / {formatInrFromPaise(metrics.refunded)}
            </Text>
          </Card>
        </View>

        <InputField
          placeholder="Filter by booking ref, guest, owner, or Razorpay ID..."
          value={query}
          onChangeText={setQuery}
        />

        <View style={styles.filterRow}>
          {(['all', 'captured', 'pending', 'failed', 'refunded'] as AdminFilter[]).map((f) => {
            const active = filter === f;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.filterPill, active && styles.filterActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f[0].toUpperCase() + f.slice(1)} ({counts[f]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              ['all', 'All Settlements'],
              ['held', 'Held in Admin (8h)'],
              ['settled', 'Credited to Owner'],
            ] as [SettlementFilter, string][]
          ).map(([key, label]) => {
            const active = settlementFilter === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setSettlementFilter(key)}
                style={[styles.filterPill, active && styles.filterActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No payment records match"
            message="Adjust your read-only search or status filter."
            actionTitle="Reset Filters"
            onAction={() => {
              setFilter('all');
              setSettlementFilter('all');
              setQuery('');
            }}
          />
        ) : (
          filtered.map((tx) => {
            const pMeta = getPaymentStatusMeta(tx.status);
            const sMeta = getSettlementStatusMeta(tx.settlementStatus);
            const isSettled = tx.settlementStatus === 'settled';
            return (
              <Card
                key={tx.id}
                onPress={() =>
                  router.push({ pathname: '/(admin)/payment/[id]', params: { id: tx.id } })
                }
                style={styles.txCard}
              >
                <View style={styles.topRow}>
                  <Text style={styles.ref}>{tx.bookingReference}</Text>
                  <View style={styles.badgePair}>
                    <Badge label={pMeta.label} bg={pMeta.bg} fg={pMeta.fg} />
                    <Badge label={sMeta.label} bg={sMeta.bg} fg={sMeta.fg} />
                  </View>
                </View>
                <Text style={styles.parties}>
                  Guest: {tx.guestName} → Admin Escrow → Owner: {tx.hostName}
                </Text>
                <Text style={styles.commLine}>
                  Admin Fee: {formatInrFromPaise(tx.commissionPaise)} •{' '}
                  {isSettled ? 'Owner Received (After 8h): ' : 'Owner Pending (After 8h): '}
                  {formatInrFromPaise(tx.hostPayablePaise)}
                </Text>
                <View style={styles.bottomRow}>
                  <Text style={styles.meta}>
                    {tx.method} • {formatDateTime(tx.createdAt)}
                  </Text>
                  <Text style={styles.amount}>{formatInrFromPaise(tx.grossAmountPaise)}</Text>
                </View>
              </Card>
            );
          })
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  logoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrap: { padding: Spacing.lg, gap: 12 },
  modeSwitchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modePill: {
    flex: 1,
    minWidth: 100,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
  },
  modePillActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  modePillText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  modePillTextActive: { color: BrandColors.warmGold },
  lockBanner: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lockText: { ...Typography.caption, color: BrandColors.ivory, flex: 1, lineHeight: 17 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.4%', padding: Spacing.md },
  kpiLabel: { ...Typography.caption, color: SemanticColors.textSecondary },
  kpiVal: { ...Typography.h3, color: BrandColors.deepNavy, marginTop: 4 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  filterActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  filterText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  filterTextActive: { color: BrandColors.white },
  txCard: { padding: Spacing.md, gap: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  ref: { ...Typography.h3, color: BrandColors.deepNavy },
  badgePair: { flexDirection: 'row', gap: 6 },
  parties: { ...Typography.body, color: BrandColors.charcoal, marginTop: 2 },
  commLine: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700', marginTop: 2 },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  meta: { ...Typography.caption, color: SemanticColors.textSecondary },
  amount: { ...Typography.h3, color: BrandColors.deepNavy },
});
