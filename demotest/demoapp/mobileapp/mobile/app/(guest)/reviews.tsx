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
  ScreenWrapper,
  StatusBanner,
} from '../../src/components/UI';
import { ReviewFormCard, ReviewPhotosStrip } from '../../src/components/ReviewWidgets';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { formatShortDate } from '../../src/utils/format';

export default function GuestMyReviewsScreen() {
  const {
    currentUser,
    apartments,
    bookings,
    reviews,
    confirmAction,
    submitGuestReview,
    editGuestReview,
    deleteGuestReview,
    logout,
  } = useAppState();

  const [addingBookingId, setAddingBookingId] = useState<string | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | undefined>();

  const guestId = currentUser?.id || 'usr_guest_01';

  const pendingStays = useMemo(
    () =>
      bookings.filter(
        (b) =>
          (b.guestId === guestId ||
            (guestId === 'usr_guest_01' && b.guestEmail === 'guest.demo@roamverly.example')) &&
          ['checked_out', 'completed'].includes(b.status) &&
          !b.reviewed
      ),
    [bookings, guestId]
  );

  const myReviews = useMemo(
    () =>
      reviews.filter(
        (r) =>
          r.guestId === guestId ||
          (guestId === 'usr_guest_01' && r.guestName === currentUser?.name)
      ),
    [reviews, guestId, currentUser?.name]
  );

  const aptMap = useMemo(
    () => new Map(apartments.map((a) => [a.id, a])),
    [apartments]
  );

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="GUEST REVIEWS"
        note="Add reviews after stays & edit published ratings"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="My Reviews & Ratings"
        subtitle={`${myReviews.length} published • ${pendingStays.length} awaiting review`}
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        {pendingStays.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Completed Stays Awaiting Your Review</Text>
            {pendingStays.map((b) =>
              addingBookingId === b.id ? (
                <ReviewFormCard
                  key={b.id}
                  heading={`Rate ${b.apartmentTitle}`}
                  submitLabel="Publish Review"
                  onCancel={() => setAddingBookingId(null)}
                  onSubmit={(r, c, cats, photos) => {
                    submitGuestReview(b.id, r, c, cats, photos);
                    setAddingBookingId(null);
                    setNotice(`Published ${r}★ review for ${b.apartmentTitle}.`);
                  }}
                />
              ) : (
                <Card key={b.id} style={styles.pendingCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{b.apartmentTitle}</Text>
                      <Text style={styles.sub}>
                        {b.reference} • {formatShortDate(b.checkInDate)} →{' '}
                        {formatShortDate(b.checkOutDate)}
                      </Text>
                    </View>
                    <Button
                      title="Write Review"
                      size="sm"
                      variant="gold"
                      onPress={() => {
                        setEditingReviewId(null);
                        setAddingBookingId(b.id);
                      }}
                    />
                  </View>
                </Card>
              )
            )}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Published Reviews ({myReviews.length})</Text>
          {myReviews.length === 0 ? (
            <EmptyState
              icon="star-outline"
              title="No published reviews yet"
              message="Complete a stay and share your stay review & category ratings here."
              actionTitle="View My Bookings"
              onAction={() => router.push('/(guest)/bookings')}
            />
          ) : (
            myReviews.map((rev) => {
              const apt = aptMap.get(rev.apartmentId);
              if (editingReviewId === rev.id) {
                return (
                  <ReviewFormCard
                    key={rev.id}
                    heading={`Edit Review • ${apt?.title || 'Stay'}`}
                    initialRating={rev.rating}
                    initialCategories={rev.categories}
                    initialComment={rev.comment}
                    initialPhotos={rev.photos}
                    submitLabel="Save Review Edits"
                    onCancel={() => setEditingReviewId(null)}
                    onSubmit={(r, c, cats, photos) => {
                      editGuestReview(rev.id, r, c, cats, photos);
                      setEditingReviewId(null);
                      setNotice('Updated your published review.');
                    }}
                  />
                );
              }
              return (
                <Card key={rev.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() =>
                        router.push({ pathname: '/(guest)/listing/[id]', params: { id: rev.apartmentId } })
                      }
                    >
                      <Text style={styles.title}>{apt?.title || 'Bistro & Bed Stay'} →</Text>
                    </TouchableOpacity>
                    <Text style={styles.stars}>{'★'.repeat(rev.rating)}</Text>
                  </View>
                  <Text style={styles.sub}>
                    {rev.unitCode ? `${rev.unitCode} • ` : ''}
                    {rev.createdAt}
                    {rev.updatedAt ? ` • Edited ${rev.updatedAt}` : ''}
                  </Text>
                  {rev.hiddenByAdmin ? (
                    <Badge
                      label="Hidden by Admin Moderation"
                      bg={SemanticColors.dangerSoft}
                      fg={SemanticColors.danger}
                    />
                  ) : null}
                  <Text style={styles.body}>{rev.comment}</Text>
                  <ReviewPhotosStrip photos={rev.photos} />
                  {rev.categories ? (
                    <Text style={styles.catLine}>
                      Cleanliness {rev.categories.cleanliness}★ • Key/Check-in {rev.categories.checkIn}★
                      • Comm {rev.categories.communication}★ • Wi-Fi {rev.categories.wifiAndAccuracy}★
                    </Text>
                  ) : null}
                  {rev.hostReply ? (
                    <View style={styles.replyBox}>
                      <Text style={styles.replyLabel}>Owner Reply</Text>
                      <Text style={styles.replyText}>{rev.hostReply}</Text>
                    </View>
                  ) : null}
                  <View style={styles.actions}>
                    <Button
                      title="Edit Review"
                      size="sm"
                      variant="outline"
                      icon="create-outline"
                      onPress={() => {
                        setAddingBookingId(null);
                        setEditingReviewId(rev.id);
                      }}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="Delete"
                      size="sm"
                      variant="ghost"
                      onPress={() => {
                        void confirmAction({
                          title: 'Delete Review',
                          message: 'Permanently delete your review for this stay?',
                          confirmText: 'Delete',
                          tone: 'danger',
                          onConfirm: async () => {
                            await deleteGuestReview(rev.id);
                            setNotice('Deleted your review.');
                          },
                        });
                      }}
                    />
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 16 },
  section: { gap: 10 },
  sectionTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  pendingCard: { borderColor: BrandColors.warmGold, backgroundColor: '#FFFDF8' },
  card: { gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { ...Typography.h3, color: BrandColors.deepNavy },
  sub: { ...Typography.caption, color: SemanticColors.textMuted },
  stars: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 15 },
  body: { ...Typography.body, color: BrandColors.charcoal, marginTop: 2 },
  catLine: { ...Typography.caption, color: SemanticColors.textSecondary },
  replyBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: BrandColors.ivory,
  },
  replyLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  replyText: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
});

