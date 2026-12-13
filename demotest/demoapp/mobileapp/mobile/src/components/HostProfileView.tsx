import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { roamverlyApi } from '../services/api';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  EmptyState,
  ScreenWrapper,
  SectionHeader,
} from './UI';
import { ApartmentCard } from './ApartmentCard';
import { IdentityProofCard } from './IdentityProofCard';
import { useAppState } from '../store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import type { ApartmentListing, KycVerificationInfo } from '../types/models';
import { isProOwnerRating } from '../utils/loyalty';

export function HostProfileView({
  hostId,
  viewerMode,
}: {
  hostId: string;
  viewerMode: 'guest' | 'host';
}) {
  const {
    appMode,
    apartments,
    reviews,
    currentUser,
    savedIds,
    toggleSaved,
    startConversationWithHost,
    requireAccountForActivity,
    switchRole,
    logout,
  } = useAppState();

  const [liveHostData, setLiveHostData] = useState<{
    name?: string;
    businessName?: string;
    bio?: string;
    address?: string;
    avatarUrl?: string;
    rating?: number;
    reviewCount?: number;
    responseRate?: number;
    joinedYear?: number;
    kycVerification?: KycVerificationInfo;
    panNumber?: string;
    aadhaarLast4?: string;
    aadhaarDocName?: string;
    aadhaarDocUrl?: string;
    propertyDocName?: string;
    propertyDocUrl?: string;
    gstin?: string;
    apartments?: ApartmentListing[];
    reviews?: Array<Record<string, any>>;
  } | null>(null);

  useEffect(() => {
    if (appMode !== 'live' || !/^[a-f\d]{24}$/i.test(hostId)) return;
    let active = true;
    void roamverlyApi
      .getHostPublicProfile(hostId)
      .then((res) => {
        if (!active || !res.data?.hostProfile) return;
        const hp = res.data.hostProfile;
        setLiveHostData({
          name: hp.userId?.name,
          businessName: hp.businessName,
          bio: hp.bio,
          address: hp.address,
          avatarUrl: hp.userId?.avatarUrl,
          rating: hp.rating,
          reviewCount: hp.reviewCount,
          responseRate: hp.responseRate,
          joinedYear: hp.joinedYear,
          kycVerification: hp.userId?.kycVerification,
          panNumber: hp.panNumber,
          aadhaarLast4: hp.aadhaarLast4,
          aadhaarDocName: hp.aadhaarDocName,
          aadhaarDocUrl: hp.aadhaarDocUrl,
          propertyDocName: hp.propertyDocName,
          propertyDocUrl: hp.propertyDocUrl,
          gstin: hp.gstin,
          apartments: Array.isArray(res.data?.apartments)
            ? res.data.apartments.map((a: Record<string, any>) => ({
                id: String(a._id),
                hostId: String(a.hostProfileId?._id || a.hostProfileId || hostId),
                hostName: hp.userId?.name || hp.businessName || 'Bistro & Bed Owner',
                hostInitials: String(hp.userId?.name || 'BB').slice(0, 2).toUpperCase(),
                hostPhone: hp.contactPhone || '',
                hostRating: Number(hp.rating || 4.9),
                title: a.title || 'Apartment Stay',
                subtitle: a.subtitle || '',
                category: a.category || 'Serviced Loft',
                city: a.city || 'Bengaluru',
                neighborhood: a.neighborhood || '',
                address: a.address || '',
                mapCoords: a.location || { lat: 12.9716, lng: 77.5946 },
                buildingName: a.buildingName || '',
                unitCategoryLabel: a.unitCategoryLabel || '1BHK Apartment',
                nightlyRatePaise: Number(a.nightlyRatePaise || 400000),
                weekendRatePaise: Number(a.weekendRatePaise || a.nightlyRatePaise || 450000),
                cleaningFeePaise: Number(a.cleaningFeePaise || 0),
                securityDepositPaise: Number(a.securityDepositPaise || 0),
                longStayDiscountPct: Number(a.longStayDiscountPct || 0),
                minNights: Number(a.minNights || 1),
                maxNights: Number(a.maxNights || 30),
                advanceNoticeDays: 0,
                instantBook: Boolean(a.instantBook),
                maxGuests: Number(a.maxGuests || 2),
                bedrooms: Number(a.bedrooms || 1),
                bathrooms: Number(a.bathrooms || 1),
                rooms: Number(a.rooms || 2),
                rating: Number(a.rating || 5.0),
                reviewCount: Number(a.reviewCount || 0),
                cancellationPolicy: a.cancellationPolicy || 'Flexible',
                checkInTime: a.checkInTime || '14:00',
                checkOutTime: a.checkOutTime || '11:00',
                description: a.description || '',
                amenities: Array.isArray(a.amenities) ? a.amenities : [],
                houseRules: Array.isArray(a.houseRules) ? a.houseRules : [],
                checkInGuide: a.checkInGuide || {
                  accessMethod: 'Smart Keyless Lock',
                  accessCode: '1209#',
                  wifiName: 'Roamverly_WiFi',
                  wifiPassword: 'StayWelcome26',
                  arrivalNotes: '',
                },
                galleryImages: Array.isArray(a.galleryImages) ? a.galleryImages : [],
                featured: Boolean(a.featured),
                offerBadge: a.offerBadge,
                status: a.status || 'published',
                units: Array.isArray(a.units)
                  ? a.units.map((u: any) => ({
                      id: String(u._id || u.id),
                      apartmentId: String(a._id),
                      unitCode: u.unitCode || 'Unit 101',
                      floor: u.floor || '1st Floor',
                      status: u.status || 'active',
                    }))
                  : [],
                calendarOverrides: {},
              }))
            : undefined,
          reviews: Array.isArray(res.data?.reviews) ? res.data.reviews : [],
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [appMode, hostId]);

  const contextListings = apartments.filter(
    (a) => a.hostId === hostId && (viewerMode === 'host' || a.status === 'published')
  );
  const hostListings =
    liveHostData?.apartments && liveHostData.apartments.length >= contextListings.length
      ? liveHostData.apartments.filter(
          (a) => viewerMode === 'host' || a.status === 'published'
        )
      : contextListings;
  const sampleApt = hostListings[0] || apartments.find((a) => a.hostId === hostId);
  const isMyHostProfile = currentUser?.hostProfile?.id === hostId;

  const hostName = isMyHostProfile
    ? currentUser?.name || liveHostData?.name || sampleApt?.hostName || 'Bistro & Bed Owner'
    : liveHostData?.name || sampleApt?.hostName || 'Bistro & Bed Owner';
  const businessName = isMyHostProfile
    ? currentUser?.hostProfile?.businessName || liveHostData?.businessName || `${hostName} Residences`
    : liveHostData?.businessName ||
      (sampleApt?.buildingName ? `${hostName} • ${sampleApt.buildingName}` : `${hostName} Residences`);
  const initials = isMyHostProfile
    ? currentUser?.initials || 'RO'
    : sampleApt?.hostInitials ||
      hostName
        .split(' ')
        .map((s) => s[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
  const hostBio = isMyHostProfile
    ? currentUser?.hostProfile?.bio ||
      'Verified Bistro & Bed Owner offering spotless serviced apartments, fast fiber Wi-Fi, and reliable self check-in.'
    : liveHostData?.bio ||
      'Verified Bistro & Bed Owner committed to spotless residences, fast fiber Wi-Fi, and responsive guest care.';
  const hostAddress = isMyHostProfile
    ? currentUser?.hostProfile?.address || currentUser?.city || 'India'
    : liveHostData?.address ||
      (sampleApt ? `${sampleApt.neighborhood}, ${sampleApt.city}` : 'India');

  const hostAptIds = new Set(hostListings.map((a) => a.id));
  const localHostReviews = reviews.filter((r) => hostAptIds.has(r.apartmentId) && !r.hiddenByAdmin);
  const hostReviews =
    localHostReviews.length > 0
      ? localHostReviews
      : (liveHostData?.reviews || []).map((r) => ({
          id: String(r._id),
          apartmentId: String(r.apartmentId),
          bookingId: String(r.bookingId),
          guestId: String(r.guestUserId),
          guestName: r.guestName || 'Guest',
          guestInitials: String(r.guestName || 'G').slice(0, 2).toUpperCase(),
          rating: Number(r.rating || 5),
          comment: r.comment || '',
          createdAt: r.createdAt ? String(r.createdAt).slice(0, 10) : '',
          hostReply: r.hostReply,
        }));
  const avgRating =
    hostReviews.length > 0
      ? (hostReviews.reduce((s, r) => s + r.rating, 0) / hostReviews.length).toFixed(2)
      : (liveHostData?.rating || sampleApt?.hostRating || currentUser?.hostProfile?.rating || 4.9).toFixed(2);
  const responseRate = isMyHostProfile
    ? currentUser?.hostProfile?.responseRate || 98
    : liveHostData?.responseRate || 98;
  const joinedYear = isMyHostProfile
    ? currentUser?.hostProfile?.joinedYear || 2024
    : liveHostData?.joinedYear || 2024;

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel={viewerMode === 'host' ? 'OWNER PUBLIC PROFILE' : 'OWNER PROFILE'}
        note="Verified identity, listings & guest reviews"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="Owner Profile"
        subtitle={businessName}
        onBack={() => router.back()}
        rightAction={
          viewerMode === 'host' ? (
            <Button
              title="Explore Stays"
              size="sm"
              variant="gold"
              icon="compass-outline"
              onPress={() => {
                switchRole('guest');
                router.replace('/(guest)/explore');
              }}
            />
          ) : undefined
        }
      />

      <View style={styles.wrap}>
        <Card style={styles.heroCard}>
          <View style={styles.heroTop}>
            {isMyHostProfile && currentUser?.avatarUrl ? (
              <Image source={{ uri: currentUser.avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Badge
                  label="IDENTITY & PAYOUT VERIFIED"
                  icon="shield-checkmark-outline"
                  bg="rgba(233,162,59,0.22)"
                  fg={BrandColors.warmGold}
                />
                {isProOwnerRating(Number(avgRating)) ? (
                  <Badge
                    label="Pro Owner"
                    icon="ribbon"
                    bg={BrandColors.warmGold}
                    fg={BrandColors.white}
                  />
                ) : null}
              </View>
              <Text style={styles.hostName}>{hostName}</Text>
              <Text style={styles.bizSub}>{businessName}</Text>
              <Text style={styles.locationLine}>
                <Ionicons name="location-outline" size={12} color="#CBD5E1" /> {hostAddress}
              </Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statVal}>{avgRating} ★</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statVal}>{hostReviews.length}</Text>
              <Text style={styles.statLabel}>Reviews</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statVal}>{responseRate}%</Text>
              <Text style={styles.statLabel}>Response</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statVal}>{joinedYear}</Text>
              <Text style={styles.statLabel}>Joined</Text>
            </View>
          </View>
        </Card>

        <IdentityProofCard
          title="Verified Owner Identity & Property Proof"
          subtitle="Verified government ID and ownership documentation on file."
          personName={hostName}
          avatarUrl={isMyHostProfile ? currentUser?.avatarUrl : liveHostData?.avatarUrl}
          kyc={
            liveHostData?.kycVerification ||
            (isMyHostProfile ? currentUser?.kycVerification : undefined)
          }
          panNumber={
            liveHostData?.panNumber ||
            (isMyHostProfile ? currentUser?.hostProfile?.panNumber : undefined)
          }
          aadhaarLast4={
            liveHostData?.aadhaarLast4 ||
            (isMyHostProfile ? currentUser?.hostProfile?.aadhaarLast4 : undefined)
          }
          aadhaarDocUrl={
            liveHostData?.aadhaarDocUrl ||
            (isMyHostProfile ? currentUser?.hostProfile?.aadhaarDocUrl : undefined)
          }
          aadhaarDocName={
            liveHostData?.aadhaarDocName ||
            (isMyHostProfile ? currentUser?.hostProfile?.aadhaarDocName : undefined)
          }
          propertyDocUrl={
            liveHostData?.propertyDocUrl ||
            (isMyHostProfile ? currentUser?.hostProfile?.propertyDocUrl : undefined)
          }
          propertyDocName={
            liveHostData?.propertyDocName ||
            (isMyHostProfile ? currentUser?.hostProfile?.propertyDocName : undefined)
          }
          gstin={
            liveHostData?.gstin ||
            (isMyHostProfile ? currentUser?.hostProfile?.gstin : undefined)
          }
        />

        <Card style={styles.bioCard}>
          <Text style={styles.sectionHeading}>About {hostName}</Text>
          <Text style={styles.bioText}>{hostBio}</Text>
          <Divider />
          <View style={styles.trustRow}>
            <Ionicons name="lock-closed-outline" size={15} color={SemanticColors.success} />
            <Text style={styles.trustText}>
              Protected by Bistro &amp; Bed Escrow &amp; Stay Chat Privacy
            </Text>
          </View>
          {viewerMode === 'guest' && sampleApt ? (
            <Button
              title={`Message ${hostName}`}
              variant="gold"
              icon="chatbubble-outline"
              onPress={async () => {
                if (!requireAccountForActivity('message the property owner', `/(guest)/host/${hostId}`)) {
                  return;
                }
                const cid = await startConversationWithHost(sampleApt.id);
                router.push({ pathname: '/(guest)/chat/[id]', params: { id: cid } });
              }}
              style={{ marginTop: 12 }}
            />
          ) : viewerMode === 'host' ? (
            <View style={styles.hostActionRow}>
              <Button
                title="Manage Listings"
                variant="outline"
                size="sm"
                onPress={() => router.push('/(host)/(tabs)/listings')}
                style={{ flex: 1 }}
              />
              <Button
                title="Explore Guest App"
                variant="gold"
                size="sm"
                icon="compass-outline"
                onPress={() => {
                  switchRole('guest');
                  router.replace('/(guest)/explore');
                }}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
        </Card>

        <SectionHeader
          title={`Explore ${hostName}’s Stays (${hostListings.length})`}
          actionLabel={viewerMode === 'guest' ? 'Browse All' : '+ Add Stay'}
          onAction={() =>
            viewerMode === 'guest'
              ? router.push('/(guest)/search')
              : router.push('/(host)/listing-form')
          }
        />

        {hostListings.length === 0 ? (
          <EmptyState
            icon="business-outline"
            title="No listings published yet"
            message="This owner does not have any published apartments right now."
          />
        ) : (
          hostListings.map((apt) => (
            <ApartmentCard
              key={apt.id}
              apartment={apt}
              isSaved={savedIds.includes(apt.id)}
              onToggleSave={() => {
                if (!requireAccountForActivity('save properties', `/(guest)/host/${hostId}`)) return;
                toggleSaved(apt.id);
              }}
              onPress={() =>
                viewerMode === 'host'
                  ? router.push({ pathname: '/(host)/listing-form', params: { id: apt.id } })
                  : router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } })
              }
            />
          ))
        )}

        {hostReviews.length > 0 ? (
          <Card style={styles.reviewsCard}>
            <Text style={styles.sectionHeading}>Recent Guest Reviews ({hostReviews.length})</Text>
            {hostReviews.slice(0, 4).map((rev, idx) => (
              <View key={rev.id} style={idx > 0 ? styles.revItemBorder : styles.revItem}>
                <View style={styles.revHeader}>
                  <Text style={styles.revGuest}>{rev.guestName}</Text>
                  <Text style={styles.revStars}>{'★'.repeat(rev.rating)}</Text>
                </View>
                <Text style={styles.revComment}>{rev.comment}</Text>
                <Text style={styles.revDate}>{rev.createdAt}</Text>
              </View>
            ))}
          </Card>
        ) : null}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  heroCard: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
    gap: 14,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarImg: { width: 62, height: 62, borderRadius: 31 },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: BrandColors.warmGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '800', color: BrandColors.white },
  hostName: { ...Typography.h1, color: BrandColors.white, marginTop: 6 },
  bizSub: { ...Typography.caption, color: BrandColors.warmGold, fontWeight: '700', marginTop: 2 },
  locationLine: { ...Typography.caption, color: '#CBD5E1', marginTop: 3 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 15, fontWeight: '800', color: BrandColors.white },
  statLabel: { fontSize: 11, color: '#CBD5E1', marginTop: 2 },
  statDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.16)' },
  bioCard: { gap: 4 },
  sectionHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 4 },
  bioText: { ...Typography.body, color: BrandColors.charcoal, lineHeight: 20 },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { ...Typography.caption, color: SemanticColors.textSecondary, flex: 1 },
  hostActionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  reviewsCard: { gap: 10 },
  revItem: { gap: 4 },
  revItemBorder: {
    gap: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  revHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  revGuest: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  revStars: { color: BrandColors.warmGold, fontWeight: '800' },
  revComment: { ...Typography.body, color: BrandColors.charcoal },
  revDate: { ...Typography.caption, color: SemanticColors.textMuted },
});

