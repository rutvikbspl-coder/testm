import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  EmptyState,
  InputField,
  ScreenWrapper,
  StatusBanner,
} from '../../src/components/UI';
import { ReviewCategorySummary, ReviewPhotosStrip } from '../../src/components/ReviewWidgets';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';

type HostReviewFilter = 'all' | 'needs_reply' | 'replied' | 'flagged';

export default function HostReviewsScreen() {
  const { reviews, apartments, currentUser, replyToReview, reportReview } = useAppState();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [filter, setFilter] = useState<HostReviewFilter>('all');
  const [notice, setNotice] = useState<string | undefined>();

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const myApartments = apartments.filter((a) => a.hostId === hostId);
  const myAptMap = new Map(myApartments.map((a) => [a.id, a.title]));
  const hostReviews = reviews.filter((r) => myAptMap.has(r.apartmentId));
  const visibleReviews = hostReviews.filter((r) => !r.hiddenByAdmin);

  const counts = useMemo(() => {
    return {
      all: hostReviews.length,
      needs_reply: hostReviews.filter((r) => !r.hostReply && !r.hiddenByAdmin).length,
      replied: hostReviews.filter((r) => Boolean(r.hostReply)).length,
      flagged: hostReviews.filter((r) => Boolean(r.reported || r.hiddenByAdmin)).length,
    };
  }, [hostReviews]);

  const filtered = useMemo(() => {
    return hostReviews.filter((r) => {
      if (filter === 'needs_reply') return !r.hostReply && !r.hiddenByAdmin;
      if (filter === 'replied') return Boolean(r.hostReply);
      if (filter === 'flagged') return Boolean(r.reported || r.hiddenByAdmin);
      return true;
    });
  }, [hostReviews, filter]);

  const avgRating =
    visibleReviews.length > 0
      ? (visibleReviews.reduce((s, r) => s + r.rating, 0) / visibleReviews.length).toFixed(1)
      : '4.9';

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="OWNER REVIEWS" note="View category ratings, add/edit replies & flag" />
      <AppHeader
        title="Guest Reviews & Replies"
        subtitle={`${hostReviews.length} review(s) • ${avgRating}★ average`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <ReviewCategorySummary
          reviews={visibleReviews}
          title="Owner Quality & Category Breakdown"
        />

        <View style={styles.filterRow}>
          {(
            [
              ['all', `All (${counts.all})`],
              ['needs_reply', `Needs Reply (${counts.needs_reply})`],
              ['replied', `Replied (${counts.replied})`],
              ['flagged', `Flagged (${counts.flagged})`],
            ] as [HostReviewFilter, string][]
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
            icon="star-outline"
            title="No reviews in this filter"
            message="Guest reviews after completed stays on your apartments will appear here."
            actionTitle={filter !== 'all' ? 'Show All Reviews' : undefined}
            onAction={filter !== 'all' ? () => setFilter('all') : undefined}
          />
        ) : (
          filtered.map((rev) => {
            const isEditingReply = editingReplyId === rev.id;
            const showReplyForm = !rev.hostReply || isEditingReply;
            return (
              <Card key={rev.id} style={styles.card}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.author}>{rev.guestName}</Text>
                    <Text style={styles.date}>
                      {myAptMap.get(rev.apartmentId) || 'Bistro & Bed Stay'}
                      {rev.unitCode ? ` • ${rev.unitCode}` : ''} • {rev.createdAt}
                      {rev.updatedAt ? ` (Edited ${rev.updatedAt})` : ''}
                    </Text>
                  </View>
                  <Text style={styles.stars}>{'★'.repeat(rev.rating)}</Text>
                </View>

                <View style={styles.badges}>
                  {rev.hiddenByAdmin ? (
                    <Badge
                      label="Hidden by Admin"
                      bg={SemanticColors.dangerSoft}
                      fg={SemanticColors.danger}
                    />
                  ) : null}
                  {rev.reported ? (
                    <Badge
                      label="Flagged for Admin Review"
                      bg={SemanticColors.warningSoft}
                      fg={SemanticColors.warning}
                    />
                  ) : null}
                </View>

                <Text style={styles.body}>{rev.comment}</Text>
                <ReviewPhotosStrip photos={rev.photos} />

                {rev.categories ? (
                  <Text style={styles.catLine}>
                    Cleanliness {rev.categories.cleanliness}★ • Key/Check-in {rev.categories.checkIn}★
                    • Comm {rev.categories.communication}★ • Wi-Fi {rev.categories.wifiAndAccuracy}★
                  </Text>
                ) : null}

                {rev.adminNote ? (
                  <Text style={styles.adminNote}>Admin Note: {rev.adminNote}</Text>
                ) : null}

                {rev.hostReply && !isEditingReply ? (
                  <View style={styles.replyBox}>
                    <View style={styles.topRow}>
                      <Text style={styles.replyLabel}>
                        Your Public Reply
                        {rev.hostReplyUpdatedAt ? ` (${rev.hostReplyUpdatedAt})` : ''}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setReplyDrafts((prev) => ({ ...prev, [rev.id]: rev.hostReply || '' }));
                          setEditingReplyId(rev.id);
                        }}
                      >
                        <Text style={styles.editLink}>Edit Reply</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.replyText}>{rev.hostReply}</Text>
                  </View>
                ) : null}

                {showReplyForm ? (
                  <View style={{ marginTop: 8 }}>
                    <InputField
                      label={isEditingReply ? 'Edit Public Reply' : 'Public Owner Reply'}
                      placeholder="Thank the guest or share helpful stay updates..."
                      value={replyDrafts[rev.id] ?? ''}
                      onChangeText={(txt) => {
                        setReplyDrafts((prev) => ({ ...prev, [rev.id]: txt }));
                        setReplyErrors((prev) => {
                          const copy = { ...prev };
                          delete copy[rev.id];
                          return copy;
                        });
                      }}
                      error={replyErrors[rev.id]}
                      multiline
                    />
                    <View style={styles.actions}>
                      {isEditingReply ? (
                        <Button
                          title="Cancel"
                          size="sm"
                          variant="outline"
                          onPress={() => setEditingReplyId(null)}
                        />
                      ) : null}
                      <Button
                        title={isEditingReply ? 'Save Reply' : 'Post Reply'}
                        size="sm"
                        variant="gold"
                        onPress={() => {
                          const txt = replyDrafts[rev.id]?.trim();
                          if (!txt) {
                            setReplyErrors((prev) => ({
                              ...prev,
                              [rev.id]: 'Write a reply before posting.',
                            }));
                            return;
                          }
                          replyToReview(rev.id, txt);
                          setEditingReplyId(null);
                          setNotice(`Saved owner reply for ${rev.guestName}'s review.`);
                        }}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </View>
                ) : null}

                {!rev.reported ? (
                  flaggingId === rev.id ? (
                    <View style={styles.flagBox}>
                      <InputField
                        label="Reason for Admin Moderation"
                        placeholder="e.g., Inaccurate noise complaint or policy dispute"
                        value={flagReason}
                        onChangeText={setFlagReason}
                      />
                      <View style={styles.actions}>
                        <Button
                          title="Cancel"
                          size="sm"
                          variant="outline"
                          onPress={() => {
                            setFlaggingId(null);
                            setFlagReason('');
                          }}
                        />
                        <Button
                          title="Submit Flag to Admin"
                          size="sm"
                          variant="danger"
                          onPress={() => {
                            reportReview(rev.id, flagReason);
                            setFlaggingId(null);
                            setFlagReason('');
                            setNotice('Review flagged for Admin Moderation.');
                          }}
                          style={{ flex: 1 }}
                        />
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        setFlaggingId(rev.id);
                        setFlagReason('');
                      }}
                      style={{ marginTop: 4 }}
                    >
                      <Text style={styles.flagLink}>Flag for Admin Moderation →</Text>
                    </TouchableOpacity>
                  )
                ) : null}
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
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  filterActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  filterText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  filterTextActive: { color: BrandColors.white },
  card: { gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  author: { ...Typography.h3, color: BrandColors.deepNavy },
  stars: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 15 },
  date: { ...Typography.caption, color: SemanticColors.textMuted, marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  body: { ...Typography.body, color: BrandColors.charcoal, marginTop: 2 },
  catLine: { ...Typography.caption, color: SemanticColors.textSecondary },
  adminNote: {
    ...Typography.caption,
    color: BrandColors.warmGoldDark,
    backgroundColor: BrandColors.warmGoldSoft,
    padding: 8,
    borderRadius: Radii.sm,
    fontWeight: '600',
  },
  replyBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: SemanticColors.background,
    gap: 3,
  },
  replyLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  editLink: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700' },
  replyText: { ...Typography.caption, color: SemanticColors.textSecondary },
  actions: { flexDirection: 'row', gap: 10 },
  flagBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: SemanticColors.dangerSoft,
  },
  flagLink: { ...Typography.caption, color: SemanticColors.danger, fontWeight: '700' },
});
