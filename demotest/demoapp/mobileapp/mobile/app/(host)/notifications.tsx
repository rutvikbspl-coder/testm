import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Button,
  Card,
  DemoBanner,
  EmptyState,
  ScreenWrapper,
  StatusBanner,
} from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { formatInrFromPaise } from '../../src/utils/format';

export default function HostNotificationsScreen() {
  const {
    appMode,
    notifications,
    bookings,
    conversations,
    currentUser,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotification,
    clearAllNotifications,
    pushPermissionStatus,
    enableBackgroundPushNotifications,
    triggerDemoReminder,
    scheduleBackgroundTestNotification,
  } = useAppState();
  const [notice, setNotice] = useState<string | undefined>();

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const myBookings = bookings.filter((b) => b.hostId === hostId);
  const pendingReq = myBookings.filter((b) => b.status === 'awaiting_host_approval');
  const inHouse = myBookings.filter((b) => b.status === 'checked_in');
  const held8h = myBookings.filter(
    (b) => b.paymentStatus === 'captured' && b.settlementStatus !== 'settled'
  );
  const unreadMsgs = conversations
    .filter((c) => c.hostId === hostId)
    .reduce((s, c) => s + c.unreadForHost, 0);

  const list = notifications.filter((n) => n.recipientRole === 'host');
  const hasUnread = list.some((n) => !n.read);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner roleLabel="OWNER ALERTS & REMINDERS" note="Live reminders, bookings & 8h payouts" />
      <AppHeader
        title="Notifications & Reminders"
        subtitle="Real-time stay reminders & Admin Escrow updates"
        onBack={() => router.back()}
        rightAction={
          list.length > 0 ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {hasUnread ? (
                <Button
                  title="Mark Read"
                  size="sm"
                  variant="outline"
                  onPress={() => markAllNotificationsRead('host')}
                />
              ) : null}
              <Button
                title="Clear All"
                size="sm"
                variant="ghost"
                onPress={() => {
                  clearAllNotifications('host');
                  setNotice('All owner notifications cleared.');
                }}
              />
            </View>
          ) : undefined
        }
      />
      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card style={styles.simCard}>
          <View style={styles.topRow}>
            <Text style={styles.simTitle}>Active Owner Reminders &amp; Push</Text>
            <Text style={styles.pushPill}>
              {pushPermissionStatus === 'granted' ? 'Push Active ✓' : 'Push Off'}
            </Text>
          </View>
          <Text style={styles.simLine}>
            • Pending Approvals: {pendingReq.length} | Active In-House: {inHouse.length} | Unread Messages: {unreadMsgs}
          </Text>
          <Text style={styles.simLine}>
            • Admin Escrow Held ({held8h.length} stays):{' '}
            {formatInrFromPaise(held8h.reduce((s, b) => s + b.hostPayablePaise, 0))} net releasing +8h post checkout
          </Text>
          {appMode === 'demo' ? (
            <>
              <Text style={styles.simSub}>Demo: Trigger Showcase Reminder Notification</Text>
              <View style={styles.triggerRow}>
                {(
                  [
                    ['checkin', 'Arrival'],
                    ['checkout', 'Check-Out'],
                    ['payout_8h', '8h Payout'],
                    ['request', 'Request'],
                  ] as const
                ).map(([preset, label]) => (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => {
                      triggerDemoReminder('host', preset);
                      setNotice(`Triggered "${label}" reminder alert.`);
                    }}
                    style={styles.triggerChip}
                  >
                    <Text style={styles.triggerText}>+ {label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            {pushPermissionStatus !== 'granted' ? (
              <Button
                title="Enable Background Push"
                size="sm"
                variant="gold"
                icon="notifications"
                onPress={async () => {
                  const st = await enableBackgroundPushNotifications();
                  setNotice(
                    st === 'granted'
                      ? 'Background push notifications enabled for this device.'
                      : 'Allow notifications in device settings to receive background alerts.'
                  );
                }}
                style={{ flex: 1 }}
              />
            ) : null}
            <Button
              title="Test Background Push (3s)"
              size="sm"
              variant="primary"
              icon="notifications-outline"
              onPress={() => scheduleBackgroundTestNotification('host')}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {list.length === 0 ? (
          <EmptyState
            icon="notifications-off-outline"
            title="No alerts"
            message="Booking requests, reminders, and payout releases will show here."
          />
        ) : (
          list.map((item) => (
            <Card
              key={item.id}
              onPress={() => {
                markNotificationRead(item.id);
                router.push(item.deepLink as never);
              }}
              style={[styles.card, !item.read ? styles.unreadCard : null].filter(Boolean) as any}
            >
              <View style={styles.row}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name={
                      item.category === 'payout'
                        ? 'wallet-outline'
                        : item.category === 'reminder'
                        ? 'alarm-outline'
                        : 'calendar-outline'
                    }
                    size={18}
                    color={BrandColors.deepNavy}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.topRow}>
                    <Text style={styles.title}>{item.title}</Text>
                    {!item.read ? <View style={styles.dot} /> : null}
                    <TouchableOpacity
                      onPress={() => {
                        clearNotification(item.id);
                        setNotice('Notification removed.');
                      }}
                      hitSlop={8}
                      style={styles.clearBtn}
                      accessibilityLabel="Clear notification"
                    >
                      <Ionicons name="close-circle-outline" size={18} color={SemanticColors.textMuted} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.desc}>{item.body}</Text>
                  <Text style={styles.time}>{item.createdAt} • Tap to open</Text>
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
  wrap: { padding: Spacing.lg, gap: 12 },
  simCard: { backgroundColor: '#FFFDF8', borderColor: BrandColors.warmGold, gap: 6 },
  simTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  simLine: { ...Typography.caption, color: BrandColors.charcoal },
  simSub: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700', marginTop: 4 },
  triggerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  triggerChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  triggerText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  card: { padding: Spacing.md },
  unreadCard: { borderColor: BrandColors.warmGold, backgroundColor: '#FFFDF8' },
  row: { flexDirection: 'row', gap: 12 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...Typography.bodySemi, color: BrandColors.deepNavy, flex: 1 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BrandColors.warmGold,
    marginLeft: 8,
  },
  clearBtn: { marginLeft: 8, padding: 2 },
  pushPill: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.warmGoldDark,
    backgroundColor: BrandColors.warmGoldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  desc: { ...Typography.body, color: SemanticColors.textSecondary, marginTop: 3 },
  time: { ...Typography.caption, color: SemanticColors.textMuted, marginTop: 5 },
});
