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
import { buildAdminHostsList } from '../../src/utils/adminHosts';
import { formatInrFromPaise } from '../../src/utils/format';

type HostFilter = 'all' | 'verified' | 'with_escrow';

export default function AdminHostsDirectoryScreen() {
  const {
    appMode,
    adminHosts,
    apartments,
    bookings,
    payments,
    reviews,
    currentUser,
    confirmAction,
    logout,
  } = useAppState();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HostFilter>('all');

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

  const filtered = useMemo(() => {
    return hosts
      .filter((h) => {
        if (filter === 'verified') return h.verificationStatus === 'verified';
        if (filter === 'with_escrow') return h.heldEscrowGrossPaise > 0;
        return true;
      })
      .filter((h) => {
        if (!query.trim()) return true;
        return `${h.hostName} ${h.businessName} ${h.hostId} ${h.address} ${h.panNumber}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      });
  }, [hosts, filter, query]);

  const flaggedReviewCount = reviews.filter((r) => r.reported).length;

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="ADMIN • OWNER PROFILES (READ-ONLY)"
        note="Inspect Owner KYC, Payout Route & Escrow Balances"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="Admin Owner Profiles"
        subtitle={`${hosts.length} registered owner account(s) • Read-Only`}
        onBack={() => router.replace('/(admin)/payments')}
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
          <TouchableOpacity
            onPress={() => router.replace('/(admin)/payments')}
            style={styles.modePill}
          >
            <Text style={styles.modePillText}>Escrow Payments</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.replace('/(admin)/reviews')}
            style={styles.modePill}
          >
            <Text style={styles.modePillText}>
              Reviews ({reviews.length}
              {flaggedReviewCount > 0 ? ` • ${flaggedReviewCount}` : ''})
            </Text>
          </TouchableOpacity>
          <View style={[styles.modePill, styles.modePillActive]}>
            <Text style={[styles.modePillText, styles.modePillTextActive]}>
              Owners ({hosts.length})
            </Text>
          </View>
        </View>

        <Card style={styles.infoBanner}>
          <View style={styles.infoRow}>
            <Ionicons name="shield-checkmark" size={18} color={BrandColors.warmGold} />
            <Text style={styles.infoText}>
              Read-Only Owner Audit: Inspect KYC (Aadhaar/PAN/Property NOC), Razorpay Route payout accounts, listings, and escrow payouts.
            </Text>
          </View>
        </Card>

        <InputField
          placeholder="Search owner name, business, city, PAN, or owner ID..."
          value={query}
          onChangeText={setQuery}
        />

        <View style={styles.filterRow}>
          {(
            [
              ['all', `All Owners (${hosts.length})`],
              ['verified', 'KYC Verified'],
              ['with_escrow', 'Active Escrow Hold'],
            ] as [HostFilter, string][]
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setFilter(key)}
                style={[styles.filterPill, active && styles.filterActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="No owners match filter"
            message="Adjust your search query or filter."
            actionTitle="Show All Owners"
            onAction={() => {
              setFilter('all');
              setQuery('');
            }}
          />
        ) : (
          filtered.map((h) => (
            <Card
              key={h.hostId}
              onPress={() =>
                router.push({ pathname: '/(admin)/host/[id]', params: { id: h.hostId } })
              }
              style={styles.hostCard}
            >
              <View style={styles.topRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{h.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.hostName}>{h.hostName}</Text>
                    <Badge
                      label={h.verificationStatus === 'verified' ? 'Verified' : 'Pending'}
                      bg={SemanticColors.successSoft}
                      fg={SemanticColors.success}
                    />
                  </View>
                  <Text style={styles.bizName}>{h.businessName}</Text>
                  <Text style={styles.meta}>
                    ID: {h.hostId} • ★ {h.rating.toFixed(1)} • {h.publishedCount}/{h.listings.length}{' '}
                    published listings
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Identity & Property KYC</Text>
                  <Text style={styles.metricVal}>
                    Aadhaar {h.aadhaarLast4} • PAN {h.panNumber}
                  </Text>
                  <Text style={styles.meta}>
                    {h.aadhaarDocUrl || h.userKyc?.documentUrl ? 'ID Photo ✓' : 'ID On File'} •{' '}
                    {h.propertyDocUrl ? 'Property Photo ✓' : 'NOC On File'} • {h.accountNumberMasked}
                  </Text>
                </View>
                <View style={styles.metricCellRight}>
                  <Text style={styles.metricLabel}>Held / Settled</Text>
                  <Text style={styles.metricVal}>
                    {formatInrFromPaise(h.heldEscrowGrossPaise)} /{' '}
                    {formatInrFromPaise(h.settledNetPaise)}
                  </Text>
                </View>
              </View>
            </Card>
          ))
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
  infoBanner: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { ...Typography.caption, color: BrandColors.ivory, flex: 1, lineHeight: 17 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  filterActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  filterText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  filterTextActive: { color: BrandColors.white },
  hostCard: { padding: Spacing.md, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  hostName: { ...Typography.h3, color: BrandColors.deepNavy },
  bizName: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700', marginTop: 1 },
  meta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  metricCell: { flex: 1 },
  metricCellRight: { flex: 1, alignItems: 'flex-end' },
  metricLabel: { fontSize: 10, fontWeight: '700', color: SemanticColors.textMuted },
  metricVal: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy, marginTop: 2 },
});

