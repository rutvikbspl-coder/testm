import React, { useState } from 'react';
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
} from '../../../src/components/UI';
import { ListingImage } from '../../../src/components/ListingImage';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import { pickAndUploadImage } from '../../../src/utils/cloudinary';
import { formatInrFromPaise } from '../../../src/utils/format';

export default function HostListingsScreen() {
  const {
    appMode,
    apartments,
    currentUser,
    saveListing,
    toggleListingStatus,
    duplicateListing,
    deleteListing,
    confirmAction,
    switchRole,
    logout,
  } = useAppState();
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploadingAptId, setUploadingAptId] = useState<string | null>(null);

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const myListings = apartments.filter((a) => a.hostId === hostId);

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="OWNER LISTINGS"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="My Listings"
        subtitle={`${myListings.length} properties • Eligible self-publish`}
        rightAction={
          <Button
            title="+ Add"
            size="sm"
            variant="gold"
            onPress={() => router.push('/(host)/listing-form')}
          />
        }
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner
            tone={notice.tone}
            message={notice.text}
            onDismiss={() => setNotice(null)}
          />
        ) : null}

        <Button
          title="Manage Units & Booking Mapping"
          variant="outline"
          icon="layers-outline"
          onPress={() => router.push('/(host)/units')}
        />

        {myListings.length === 0 ? (
          <EmptyState
            icon="business-outline"
            title="No apartments yet"
            message="Create your first apartment listing and configure units and rates."
            actionTitle="Add Apartment"
            onAction={() => router.push('/(host)/listing-form')}
          />
        ) : (
          myListings.map((apt) => (
            <Card key={apt.id} style={styles.card}>
              <View style={styles.row}>
                <ListingImage uri={apt.galleryImages[0]} style={styles.thumb} label={apt.city} />
                <View style={styles.info}>
                  <View style={styles.topRow}>
                    <Badge
                      label={
                        apt.status === 'published'
                          ? 'Published'
                          : apt.status === 'draft'
                          ? 'Draft'
                          : 'Paused'
                      }
                      bg={
                        apt.status === 'published'
                          ? SemanticColors.successSoft
                          : SemanticColors.warningSoft
                      }
                      fg={
                        apt.status === 'published'
                          ? SemanticColors.success
                          : SemanticColors.warning
                      }
                    />
                    <Text style={styles.price}>{formatInrFromPaise(apt.nightlyRatePaise)}/nt</Text>
                  </View>
                  <Text style={styles.title} numberOfLines={1}>
                    {apt.title}
                  </Text>
                  <Text style={styles.sub}>
                    {apt.city} • {apt.units.length} unit(s) • {apt.galleryImages.length} photo(s) •{' '}
                    {apt.instantBook ? 'Instant' : 'Request'}
                  </Text>
                </View>
              </View>

              <View style={styles.actions}>
                <Button
                  title="Edit"
                  size="sm"
                  variant="outline"
                  onPress={() =>
                    router.push({ pathname: '/(host)/listing-form', params: { id: apt.id } })
                  }
                  style={{ flex: 1 }}
                />
                <Button
                  title="Calendar"
                  size="sm"
                  variant="outline"
                  onPress={() => router.push('/(host)/calendar')}
                  style={{ flex: 1 }}
                />
                <Button
                  title={apt.status === 'published' ? 'Pause' : 'Publish'}
                  size="sm"
                  variant={apt.status === 'published' ? 'outline' : 'gold'}
                  onPress={() => {
                    const nextAction = apt.status === 'published' ? 'Pause' : 'Publish';
                    void confirmAction({
                      title: `${nextAction} Listing`,
                      message:
                        apt.status === 'published'
                          ? `Pause "${apt.title}"? Guests won't be able to make new bookings while paused.`
                          : `Publish "${apt.title}" so guests can book immediately?`,
                      confirmText: nextAction,
                      tone: apt.status === 'published' ? 'warning' : 'primary',
                      onConfirm: () => {
                        const res = toggleListingStatus(apt.id);
                        if (!res.ok) {
                          setNotice({ tone: 'warning', text: res.reason || 'Eligibility check failed.' });
                        } else {
                          setNotice({
                            tone: 'success',
                            text:
                              apt.status === 'published'
                                ? `"${apt.title}" is now paused.`
                                : `"${apt.title}" is now published and visible to guests.`,
                          });
                        }
                      },
                    });
                  }}
                  style={{ flex: 1 }}
                />
              </View>

              <View style={styles.quickLinks}>
                <TouchableOpacity
                  disabled={uploadingAptId === apt.id}
                  onPress={async () => {
                    setUploadingAptId(apt.id);
                    try {
                      const uploaded = await pickAndUploadImage({
                        folder: 'roamverly/properties',
                        aspect: [16, 10],
                        appMode,
                      });
                      if (uploaded) {
                        saveListing({
                          id: apt.id,
                          galleryImages: [uploaded.url, ...apt.galleryImages],
                        });
                        setNotice({
                          tone: 'success',
                          text: `Added Cloudinary cover photo to "${apt.title}".`,
                        });
                      }
                    } catch (err) {
                      setNotice({
                        tone: 'warning',
                        text: err instanceof Error ? err.message : 'Unable to upload photo.',
                      });
                    } finally {
                      setUploadingAptId(null);
                    }
                  }}
                >
                  <Text style={styles.linkText}>
                    {uploadingAptId === apt.id ? 'Uploading...' : '+ Upload Photo'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    switchRole('guest');
                    router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } });
                  }}
                >
                  <Text style={styles.linkText}>Preview →</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    const copy = duplicateListing(apt.id);
                    if (copy) {
                      setNotice({
                        tone: 'success',
                        text: `Duplicated "${apt.title}" as paused draft "${copy.title}".`,
                      });
                    }
                  }}
                >
                  <Text style={styles.linkText}>Duplicate</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    setConfirmDeleteId(confirmDeleteId === apt.id ? null : apt.id)
                  }
                >
                  <Text style={[styles.linkText, { color: SemanticColors.danger }]}>Delete</Text>
                </TouchableOpacity>
              </View>

              {confirmDeleteId === apt.id ? (
                <View style={styles.deleteBar}>
                  <Text style={styles.deleteText}>Remove "{apt.title}"?</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      title="Cancel"
                      size="sm"
                      variant="outline"
                      onPress={() => setConfirmDeleteId(null)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="Confirm Delete"
                      size="sm"
                      variant="danger"
                      onPress={() => {
                        deleteListing(apt.id);
                        setConfirmDeleteId(null);
                        setNotice({ tone: 'warning', text: `Deleted "${apt.title}".` });
                      }}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ) : null}
            </Card>
          ))
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 12 },
  card: { padding: Spacing.md, gap: 10 },
  row: { flexDirection: 'row', gap: 12 },
  thumb: { width: 82, height: 82, borderRadius: Radii.md },
  info: { flex: 1, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  price: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  title: { ...Typography.h3, color: BrandColors.deepNavy },
  sub: { ...Typography.caption, color: SemanticColors.textSecondary },
  actions: { flexDirection: 'row', gap: 8 },
  quickLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    rowGap: 8,
    columnGap: 12,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  linkText: { fontSize: 12, fontWeight: '700', color: BrandColors.warmGoldDark },
  deleteBar: {
    padding: 10,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.dangerSoft,
    gap: 8,
  },
  deleteText: { ...Typography.caption, color: SemanticColors.danger, fontWeight: '700' },
});
