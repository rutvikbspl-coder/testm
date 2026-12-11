import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
import { ReviewCategorySummary, ReviewFormCard } from '../../src/components/ReviewWidgets';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';

type AdminReviewFilter = 'all' | 'flagged' | 'visible' | 'hidden';

export default function AdminReviewsModerationScreen() {
  const {
    reviews,
    apartments,
    moderateReviewByAdmin,
    deleteGuestReview,
    confirmAction,
    logout,
  } = useAppState();

  const [filter, setFilter] = useState<AdminReviewFilter>('all');
  const [query, setQuery] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | undefined>();

  const aptMap = useMemo(
    () => new Map(apartments.map((a) => [a.id, a])),
    [apartments]
  );

  const counts = useMemo(() => {
    return {
      all: reviews.length,
      flagged: reviews.filter((r) => Boolean(r.reported)).length,
      visible: reviews.filter((r) => !r.hiddenByAdmin).length,
      hidden: reviews.filter((r) => Boolean(r.hiddenByAdmin)).length,
    };
  }, [reviews]);

  const filtered = useMemo(() => {
    return reviews
      .filter((r) => {
        if (filter === 'flagged') return Boolean(r.reported);
        if (filter === 'visible') return !r.hiddenByAdmin;
        if (filter === 'hidden') return Boolean(r.hiddenByAdmin);
        return true;
      })
      .filter((r) => {
        if (!query.trim()) return true;
        const apt = aptMap.get(r.apartmentId);
        return `${r.guestName} ${r.comment} ${apt?.title || ''} ${apt?.hostName || ''} ${r.unitCode || ''}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      });
  }, [reviews, filter, query, aptMap]);

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="ADMIN • REVIEWS & MODERATION"
        note="Inspect, edit, hide/restore & resolve flagged guest reviews"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="Admin Reviews Moderation"
        subtitle={`${counts.all} reviews • ${counts.flagged} flagged • ${counts.hidden} hidden`}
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
          <View style={[styles.modePill, styles.modePillActive]}>
            <Text style={[styles.modePillText, styles.modePillTextActive]}>
              Reviews ({counts.all})
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.replace('/(admin)/hosts')}
            style={styles.modePill}
          >
            <Text style={styles.modePillText}>Owner Profiles</Text>
          </TouchableOpacity>
        </View>

        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <ReviewCategorySummary
          reviews={reviews.filter((r) => !r.hiddenByAdmin)}
          title="Platform-Wide Visible Review Health"
        />

        <InputField
          placeholder="Search guest, owner, property, unit or comment..."
          value={query}
          onChangeText={setQuery}
        />

        <View style={styles.filterRow}>
          {(
            [
              ['all', `All (${counts.all})`],
              ['flagged', `Flagged (${counts.flagged})`],
              ['visible', `Visible (${counts.visible})`],
              ['hidden', `Hidden (${counts.hidden})`],
            ] as [AdminReviewFilter, string][]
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
            icon="shield-checkmark-outline"
            title="No reviews match filter"
            message="Adjust your search query or moderation status filter."
            actionTitle="Show All Reviews"
            onAction={() => {
              setFilter('all');
              setQuery('');
            }}
          />
        ) : (
          filtered.map((rev) => {
            const apt = aptMap.get(rev.apartmentId);
            const isEditing = editingReviewId === rev.id;

            if (isEditing) {
              return (
                <View key={rev.id} style={styles.editWrap}>
                  <ReviewFormCard
                    heading={`Admin Edit • ${rev.guestName} (${apt?.title || 'Stay'})`}
                    initialRating={rev.rating}
                    initialCategories={rev.categories}
                    initialComment={rev.comment}
                    submitLabel="Save Admin Review Edit"
                    onCancel={() => setEditingReviewId(null)}
                    onSubmit={(rating, comment, categories) => {
                      moderateReviewByAdmin(rev.id, {
                        rating,
                        comment,
                        categories,
                        adminNote:
                          adminNotesDraft[rev.id] !== undefined
                            ? adminNotesDraft[rev.id]
                            : rev.adminNote,
                      });
                      setEditingReviewId(null);
                      setNotice(`Admin updated review ${rev.id} and recalculated rating.`);
                    }}
                    extraFooter={
                      <View style={{ marginTop: 6 }}>
                        <InputField
                          label="Admin Moderation Note (visible to Owner & Guest)"
                          placeholder="e.g., Redacted contact details per policy"
                          value={
                            adminNotesDraft[rev.id] !== undefined
                              ? adminNotesDraft[rev.id]
                              : rev.adminNote || ''
                          }
                          onChangeText={(txt) =>
                            setAdminNotesDraft((prev) => ({ ...prev, [rev.id]: txt }))
                          }
                        />
                      </View>
                    }
                  />
                </View>
              );
            }

            return (
              <Card key={rev.id} style={styles.card}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.guestTitle}>
                      {rev.guestName} → {apt?.title || 'Apartment'}
                    </Text>
                    <TouchableOpacity
                      disabled={!apt}
                      onPress={() =>
                        apt &&
                        router.push({ pathname: '/(admin)/host/[id]', params: { id: apt.hostId } })
                      }
                    >
                      <Text style={styles.meta}>
                        Owner: {apt?.hostName || 'Owner'}{' '}
                        {apt ? '• Inspect Owner →' : ''}
                        {rev.unitCode ? ` • ${rev.unitCode}` : ''} • {rev.createdAt}
                        {rev.updatedAt ? ` (Edited ${rev.updatedAt})` : ''}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.stars}>{'★'.repeat(rev.rating)}</Text>
                </View>

                <View style={styles.badges}>
                  <Badge
                    label={rev.hiddenByAdmin ? 'Hidden' : 'Visible'}
                    bg={rev.hiddenByAdmin ? SemanticColors.dangerSoft : SemanticColors.successSoft}
                    fg={rev.hiddenByAdmin ? SemanticColors.danger : SemanticColors.success}
                  />
                  {rev.reported ? (
                    <Badge
                      label="Flagged by Owner"
                      bg={SemanticColors.warningSoft}
                      fg={SemanticColors.warning}
                    />
                  ) : null}
                </View>

                {rev.reportReason ? (
                  <Text style={styles.flagReason}>Owner Flag Reason: {rev.reportReason}</Text>
                ) : null}

                <Text style={styles.body}>{rev.comment}</Text>

                {rev.categories ? (
                  <Text style={styles.meta}>
                    Cleanliness {rev.categories.cleanliness}★ • Key/Check-in {rev.categories.checkIn}★
                    • Comm {rev.categories.communication}★ • Wi-Fi {rev.categories.wifiAndAccuracy}★
                  </Text>
                ) : null}

                {rev.hostReply ? (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyLabel}>Owner Reply:</Text>
                    <Text style={styles.replyText}>{rev.hostReply}</Text>
                  </View>
                ) : null}

                {rev.adminNote ? (
                  <Text style={styles.adminNote}>Admin Note: {rev.adminNote}</Text>
                ) : null}

                <View style={styles.actionRow}>
                  <Button
                    title="Edit"
                    size="sm"
                    variant="outline"
                    icon="create-outline"
                    onPress={() => setEditingReviewId(rev.id)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title={rev.hiddenByAdmin ? 'Restore' : 'Hide'}
                    size="sm"
                    variant={rev.hiddenByAdmin ? 'gold' : 'outline'}
                    onPress={() => {
                      const nextHidden = !rev.hiddenByAdmin;
                      void confirmAction({
                        title: nextHidden ? 'Hide Public Review' : 'Restore Public Review',
                        message: nextHidden
                          ? `Hide ${rev.guestName}'s review from public listings and rating averages?`
                          : `Restore ${rev.guestName}'s review to public listings?`,
                        confirmText: nextHidden ? 'Hide Review' : 'Restore Review',
                        tone: nextHidden ? 'warning' : 'primary',
                        onConfirm: () => {
                          moderateReviewByAdmin(rev.id, { hiddenByAdmin: nextHidden });
                          setNotice(
                            nextHidden
                              ? 'Review hidden from public listing.'
                              : 'Review restored to public listing.'
                          );
                        },
                      });
                    }}
                    style={{ flex: 1 }}
                  />
                  {rev.reported ? (
                    <Button
                      title="Resolve Flag"
                      size="sm"
                      variant="primary"
                      onPress={() => {
                        void confirmAction({
                          title: 'Resolve Review Flag',
                          message: `Clear the reported flag on ${rev.guestName}'s review?`,
                          confirmText: 'Resolve Flag',
                          tone: 'primary',
                          onConfirm: () => {
                            moderateReviewByAdmin(rev.id, { reported: false });
                            setNotice('Marked owner flag as resolved.');
                          },
                        });
                      }}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  <Button
                    title="Delete"
                    size="sm"
                    variant="danger"
                    onPress={() => {
                      void confirmAction({
                        title: 'Delete Review Permanently',
                        message: `Permanently delete ${rev.guestName}'s review and recalculate listing rating?`,
                        confirmText: 'Delete Forever',
                        tone: 'danger',
                        onConfirm: async () => {
                          await deleteGuestReview(rev.id);
                          setNotice('Review deleted permanently.');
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
  modePillText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  modePillTextActive: { color: BrandColors.warmGold },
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
  editWrap: { marginBottom: 4 },
  card: { gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  guestTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  meta: { ...Typography.caption, color: SemanticColors.textMuted, marginTop: 2 },
  stars: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 15 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  flagReason: {
    ...Typography.caption,
    color: SemanticColors.warning,
    backgroundColor: SemanticColors.warningSoft,
    padding: 8,
    borderRadius: Radii.sm,
    fontWeight: '700',
  },
  body: { ...Typography.body, color: BrandColors.charcoal },
  replyBox: {
    marginTop: 4,
    padding: 8,
    borderRadius: Radii.sm,
    backgroundColor: BrandColors.ivory,
  },
  replyLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  replyText: { ...Typography.caption, color: SemanticColors.textSecondary },
  adminNote: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    backgroundColor: '#EEF2F8',
    padding: 8,
    borderRadius: Radii.sm,
    fontWeight: '600',
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
});

