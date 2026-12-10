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

export default function GuestNotificationsScreen() {
  const {
    appMode,
    notifications,
    bookings,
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

  const guestId = currentUser?.id;
  const myBookings = bookings.filter(
    (b) =>
      b.guestId === guestId ||
      (guestId === 'usr_guest_01' && b.guestEmail === 'guest.demo@roamverly.example')
  );
  const awaitingPayment = myBookings.filter((b) => b.status === 'awaiting_payment').length;
  const confirmedStays = myBookings.filter((b) => b.status === 'confirmed').length;
  const awaitingReview = myBookings.filter(
    (b) => ['checked_out', 'completed'].includes(b.status) && !b.reviewed
  ).length;

  const list = notifications.filter((n) => n.recipientRole === 'guest');
  const hasUnread = list.some((n) => !n.read);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner roleLabel="GUEST ALERTS & REMINDERS" note="Deep-linked reminders & receipts" />
      <AppHeader
        title="Notifications & Reminders"
        subtitle="Stay check-in, payment, chat & review reminders"
        onBack={() => router.back()}
        rightAction={
          list.length > 0 ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {hasUnread ? (
                <Button
                  title="Mark Read"
                  size="sm"
                  variant="outline"
                  onPress={() => markAllNotificationsRead('guest')}
                />
              ) : null}
              <Button
                title="Clear All"
                size="sm"
                variant="ghost"
                onPress={() => {
                  clearAllNotifications('guest');
                  setNotice('All guest notifications cleared.');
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
            <Text style={styles.simTitle}>Live Stay Reminders &amp; Push</Text>
            <Text style={styles.pushPill}>
              {pushPermissionStatus === 'granted' ? 'Push Active ✓' : 'Push Off'}
            </Text>
          </View>
          <Text style={styles.simLine}>
            • Pending Payment: {awaitingPayment} | Upcoming Check-ins: {confirmedStays} | Pending Reviews: {awaitingReview}
          </Text>
          {appMode === 'demo' ? (
            <>
              <Text style={styles.simSub}>Demo: Trigger Guest Reminder Notification</Text>
              <View style={styles.triggerRow}>
                {(
                  [
                    ['checkin', 'Check-in'],
                    ['checkout', 'Check-out'],
                    ['request', 'Pay Hold'],
                    ['payout_8h', 'Review'],
                  ] as const
                ).map(([preset, label]) => (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => {
                      triggerDemoReminder('guest', preset);
                      setNotice(`Triggered "${label}" guest reminder.`);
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
              onPress={() => scheduleBackgroundTestNotification('guest')}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {list.length === 0 ? (
          <EmptyState
            icon="notifications-off-outline"
            title="All caught up"
            message="Booking updates, stay reminders, payment receipts, and owner messages appear here."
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
                      item.category === 'payment'
                        ? 'card-outline'
                        : item.category === 'message'
                        ? 'chatbubble-outline'
                        : item.category === 'reminder'
                        ? 'alarm-outline'
                        : 'sparkles-outline'
                    }
                    size={18}
                    color={BrandColors.deepNavy}
                  />
                </View>
                <View style={styles.body}>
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
  body: { flex: 1 },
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
  time: { ...Typography.caption, color: SemanticColors.textMuted, marginTop: 6 },
});
