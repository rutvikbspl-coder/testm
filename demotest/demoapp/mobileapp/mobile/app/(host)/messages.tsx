import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader, Badge, Card, DemoBanner, EmptyState, ScreenWrapper } from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { getChatPrivacyState } from '../../src/utils/chatPrivacy';
import { formatDateTime } from '../../src/utils/format';

export default function HostMessagesScreen() {
  const { conversations, bookings, currentUser, startConversationForBooking } = useAppState();
  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const hostThreads = conversations.filter((c) => c.hostId === hostId || c.hostId === currentUser?.id);
  const hostBookings = bookings.filter((b) => b.hostId === hostId);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner roleLabel="OWNER INBOX" note="Reach out to any guest & use quick templates" />
      <AppHeader
        title="Guest Messages"
        subtitle="Reach out flexibly to inquiries, arrivals & in-house guests"
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {hostBookings.length > 0 ? (
          <View style={styles.reachWrap}>
            <Text style={styles.reachTitle}>Quick Reach-Out to Booked Guests</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reachStrip}
            >
              {hostBookings.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  onPress={async () => {
                    const cid = await startConversationForBooking(b.id);
                    router.push({ pathname: '/(host)/chat/[id]', params: { id: cid } });
                  }}
                  style={styles.reachChip}
                >
                  <Ionicons name="chatbubble-outline" size={14} color={BrandColors.deepNavy} />
                  <Text style={styles.reachChipText}>
                    {b.guestName} • {b.reference.slice(-4)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {hostThreads.length === 0 ? (
          <EmptyState
            icon="chatbubbles-outline"
            title="No guest messages yet"
            message="Tap any guest above or inside a booking to start messaging."
          />
        ) : (
          hostThreads.map((conv) => {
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
                  router.push({ pathname: '/(host)/chat/[id]', params: { id: conv.id } })
                }
                style={styles.card}
              >
                <View style={styles.row}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {conv.guestName
                        .split(' ')
                        .map((s) => s[0])
                        .join('')
                        .slice(0, 2)}
                    </Text>
                  </View>
                  <View style={styles.body}>
                    <View style={styles.topRow}>
                      <Text style={styles.name}>{conv.guestName}</Text>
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
                        {last?.text}
                      </Text>
                      {conv.unreadForHost > 0 ? (
                        <Badge
                          label={`${conv.unreadForHost} new`}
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
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 12 },
  reachWrap: { gap: 8 },
  reachTitle: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  reachStrip: { gap: 8 },
  reachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  reachChipText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  card: { padding: Spacing.md },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: BrandColors.warmGold, fontWeight: '800' },
  body: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { ...Typography.h3, color: BrandColors.deepNavy },
  time: { ...Typography.caption, color: SemanticColors.textMuted },
  apt: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700' },
  msgRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  preview: { ...Typography.body, color: SemanticColors.textSecondary, flex: 1 },
});
