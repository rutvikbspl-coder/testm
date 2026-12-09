import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AccountRequiredGate,
  AppHeader,
  Badge,
  Card,
  DemoBanner,
  EmptyState,
  ScreenWrapper,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, BrandMeta, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { getChatPrivacyState } from '../../../src/utils/chatPrivacy';
import { formatDateTime } from '../../../src/utils/format';

export default function GuestMessagesScreen() {
  const { conversations, bookings, currentUser, logout } = useAppState();
  const [showSupportDetails, setShowSupportDetails] = useState(false);
  const guestId = currentUser?.id || 'usr_guest_01';
  const guestThreads = conversations.filter((c) => c.guestId === guestId);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="GUEST MESSAGES"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader title="Messages" subtitle="Direct Guest–Owner apartment chats" />

      {!currentUser ? (
        <AccountRequiredGate
          title="Chat with Property Owners"
          message="Please register or sign in first to start or view conversations with owners."
          redirectPath="/(guest)/messages"
        />
      ) : (
      <View style={styles.wrap}>
        {guestThreads.length === 0 ? (
          <EmptyState
            icon="chatbubbles-outline"
            title="No messages yet"
            message="Tap Contact Owner on any apartment or booking to start chatting."
            actionTitle="Explore Apartments"
            onAction={() => router.push('/(guest)/explore')}
          />
        ) : (
          guestThreads.map((conv) => {
            const last = conv.messages[conv.messages.length - 1];
            const linkedBkg = bookings.find(
              (b) =>
                (conv.bookingReference && b.reference === conv.bookingReference) ||
                (b.apartmentId === conv.apartmentId && b.guestId === conv.guestId)
            );
            const privacy = getChatPrivacyState(linkedBkg);
            return (
              <Card
                key={conv.id}
                onPress={() =>
                  router.push({ pathname: '/(guest)/chat/[id]', params: { id: conv.id } })
                }
                style={styles.card}
              >
                <View style={styles.row}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {conv.hostName
                        .split(' ')
                        .map((s) => s[0])
                        .join('')
                        .slice(0, 2)}
                    </Text>
                  </View>
                  <View style={styles.body}>
                    <View style={styles.topRow}>
                      <Text style={styles.name}>{conv.hostName}</Text>
                      <Text style={styles.time}>
                        {last ? formatDateTime(last.createdAt) : ''}
                      </Text>
                    </View>
                    <Text style={styles.apt}>
                      {conv.apartmentTitle}
                      {conv.bookingReference ? ` • ${conv.bookingReference}` : ''}
                      {privacy.phase === 'checked_in'
                        ? ' • Contact Unlocked'
                        : privacy.phase === 'post_checkout'
                        ? ' • # Removed'
                        : ' • Privacy Protected'}
                    </Text>
                    <View style={styles.msgRow}>
                      <Text style={styles.preview} numberOfLines={1}>
                        {last?.text || 'No messages yet'}
                      </Text>
                      {conv.unreadForGuest > 0 ? (
                        <Badge
                          label={`${conv.unreadForGuest} new`}
                          bg={BrandColors.warmGoldSoft}
                          fg={BrandColors.warmGoldDark}
                        />
                      ) : null}
                    </View>
                  </View>
                </View>
              </Card>
            );
          })
        )}

        <Card
          onPress={() => setShowSupportDetails((v) => !v)}
          style={styles.supportCard}
        >
          <View style={styles.supportRow}>
            <Ionicons name="help-buoy-outline" size={22} color={BrandColors.deepNavy} />
            <View style={{ flex: 1 }}>
              <Text style={styles.supportTitle}>Bistro &amp; Bed Platform Support (Option 1)</Text>
              <Text style={styles.supportSub}>
                Email: {BrandMeta.supportEmail} • Phone: {BrandMeta.supportPhone}
              </Text>
              {showSupportDetails ? (
                <Text style={styles.supportExtra}>
                  24x7 arrival assistance & payment support. For booking-specific questions, tap any owner thread above.
                </Text>
              ) : null}
            </View>
            <Ionicons
              name={showSupportDetails ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={BrandColors.deepNavy}
            />
          </View>
        </Card>
      </View>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 12 },
  card: { padding: Spacing.md },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 15 },
  body: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { ...Typography.h3, color: BrandColors.deepNavy },
  time: { ...Typography.caption, color: SemanticColors.textMuted },
  apt: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700', marginTop: 1 },
  msgRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  preview: { ...Typography.body, color: SemanticColors.textSecondary, flex: 1 },
  supportCard: { backgroundColor: '#EEF2F8', marginTop: Spacing.sm },
  supportRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  supportTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  supportSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  supportExtra: { ...Typography.caption, color: BrandColors.deepNavy, marginTop: 6, lineHeight: 17 },
});

