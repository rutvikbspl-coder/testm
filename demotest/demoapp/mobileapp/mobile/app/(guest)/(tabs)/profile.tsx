import React, { useEffect, useState } from 'react';
import { View, Text, Switch, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SupportContactCard } from '../../../src/components/SupportContactCard';
import { IdentityProofCard } from '../../../src/components/IdentityProofCard';
import { pickAndUploadImage } from '../../../src/utils/cloudinary';
import {
  AccountRequiredGate,
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  InputField,
  ScreenWrapper,
  StatusBanner,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, BrandMeta, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';
import {
  getProGuestApartmentIds,
  getPropertyBookingCountForGuest,
  PRO_GUEST_DISCOUNT_PCT,
  PRO_GUEST_REQUIRED_BOOKINGS,
} from '../../../src/utils/loyalty';

export default function GuestProfileScreen() {
  const {
    appMode,
    currentUser,
    apartments,
    reviews,
    bookings,
    updateProfile,
    switchRole,
    enableBackgroundPushNotifications,
    pushPermissionStatus,
    confirmAction,
    logout,
    deleteAccountLive,
    savedIds,
    showToast,
  } = useAppState();
  const proGuestAptIds = getProGuestApartmentIds(bookings, currentUser?.id, currentUser?.email);
  const proGuestApartments = apartments.filter((a) => proGuestAptIds.includes(a.id));
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingKyc, setUploadingKyc] = useState(false);
  const [editingKyc, setEditingKyc] = useState(false);
  const [kycIdType, setKycIdType] = useState<'Aadhaar' | 'Passport' | 'Driving License'>(
    currentUser?.kycVerification?.idType || 'Aadhaar'
  );
  const [kycIdNumber, setKycIdNumber] = useState(
    currentUser?.kycVerification?.idNumberMasked || ''
  );
  const myReviewCount = reviews.filter((r) => r.guestId === currentUser?.id).length;
  const pendingReviewCount = bookings.filter(
    (b) =>
      b.guestId === currentUser?.id &&
      ['checked_out', 'completed'].includes(b.status) &&
      !b.reviewed
  ).length;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser?.name || '');
  const [city, setCity] = useState(currentUser?.city || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [profileError, setProfileError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [showLegal, setShowLegal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setCity(currentUser.city);
      setPhone(currentUser.phone);
      if (currentUser.kycVerification) {
        setKycIdType(currentUser.kycVerification.idType);
        setKycIdNumber(currentUser.kycVerification.idNumberMasked);
      }
    }
  }, [currentUser?.id]);

  const isAlsoHost = currentUser?.roles.includes('host');

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="GUEST PROFILE"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader title="Profile & Account" subtitle={currentUser?.email || 'Guest Preview'} />

      {!currentUser ? (
        <AccountRequiredGate
          title="Your Bistro & Bed Account"
          message="Register an account or sign in first to access KYC, Pro Guest 10% loyalty perks, and Owner tools."
          redirectPath="/(guest)/profile"
        />
      ) : (
      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card>
          <View style={styles.profileRow}>
            <TouchableOpacity
              onPress={async () => {
                setUploadingAvatar(true);
                try {
                  const uploaded = await pickAndUploadImage({
                    folder: 'roamverly/avatars',
                    aspect: [1, 1],
                    appMode,
                  });
                  if (uploaded) {
                    updateProfile({ avatarUrl: uploaded.url });
                    setNotice(
                      `Profile photo updated (${uploaded.provider === 'cloudinary' ? 'Cloudinary CDN' : 'Cloudinary Test Mode'}).`
                    );
                  }
                } catch (err) {
                  showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.', 'danger');
                } finally {
                  setUploadingAvatar(false);
                }
              }}
              style={styles.avatarWrap}
            >
              {currentUser?.avatarUrl ? (
                <Image source={{ uri: currentUser.avatarUrl }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{currentUser?.initials || 'RV'}</Text>
                </View>
              )}
              <View style={styles.camBadge}>
                <Ionicons
                  name={uploadingAvatar ? 'hourglass-outline' : 'camera'}
                  size={12}
                  color={BrandColors.white}
                />
              </View>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{currentUser?.name}</Text>
              <Text style={styles.meta}>
                {currentUser?.city} • {currentUser?.phone}
              </Text>
              <Badge
                label={isAlsoHost ? 'Guest & Owner Account' : 'Guest Account'}
                bg={BrandColors.warmGoldSoft}
                fg={BrandColors.warmGoldDark}
              />
            </View>
            <Button
              title={editing ? 'Cancel' : 'Edit'}
              size="sm"
              variant="outline"
              onPress={() => setEditing((v) => !v)}
            />
          </View>

          {editing ? (
            <View style={{ marginTop: 14 }}>
              <InputField label="Full Name" value={name} onChangeText={setName} error={profileError} />
              <InputField label="City" value={city} onChangeText={setCity} />
              <InputField label="Contact Phone" value={phone} onChangeText={setPhone} />
              <Button
                title="Save Profile"
                onPress={() => {
                  if (!name.trim()) {
                    setProfileError('Full name is required');
                    return;
                  }
                  setProfileError(undefined);
                  updateProfile({ name: name.trim(), city: city.trim(), phone: phone.trim() });
                  setEditing(false);
                  setNotice('Profile details updated.');
                }}
              />
            </View>
          ) : null}
        </Card>

        <IdentityProofCard
          title="Your Identity Proof"
          subtitle="Shared only with hosts on your confirmed bookings & Admin compliance."
          personName={currentUser?.name}
          avatarUrl={currentUser?.avatarUrl}
          kyc={currentUser?.kycVerification}
          onEditPress={() => setEditingKyc((v) => !v)}
          editLabel={editingKyc ? 'Close' : 'Edit ID'}
        />

        {editingKyc || !currentUser?.kycVerification?.documentUrl ? (
          <Card style={{ gap: 10 }}>
            <Text style={styles.cardHeading}>Update Government ID Number & Photo</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['Aadhaar', 'Passport', 'Driving License'] as const).map((t) => {
                const active = kycIdType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setKycIdType(t)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: Radii.md,
                      borderWidth: 1,
                      borderColor: active ? BrandColors.deepNavy : SemanticColors.borderStrong,
                      backgroundColor: active ? BrandColors.deepNavy : BrandColors.white,
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: active ? BrandColors.white : BrandColors.deepNavy,
                      }}
                    >
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <InputField
              label={`${kycIdType} Number`}
              value={kycIdNumber}
              onChangeText={setKycIdNumber}
              placeholder={kycIdType === 'Aadhaar' ? 'e.g. 5482-9104-7732' : 'Document ID Number'}
            />
            <Button
              title={
                uploadingKyc
                  ? 'Uploading ID Photo...'
                  : currentUser?.kycVerification?.documentUrl
                  ? 'Save Number & Update ID Photo'
                  : 'Save Number & Upload ID Photo'
              }
              size="sm"
              variant="gold"
              icon="cloud-upload-outline"
              loading={uploadingKyc}
              onPress={async () => {
                const clean = kycIdNumber.replace(/[^a-zA-Z0-9]/g, '');
                if (clean.length < 4) {
                  showToast('ID Required', `Enter your valid ${kycIdType} number first.`, 'warning');
                  return;
                }
                const masked = /^XXXX-XXXX-\d{4}$/i.test(kycIdNumber.trim())
                  ? kycIdNumber.trim()
                  : `XXXX-XXXX-${clean.slice(-4)}`;
                setUploadingKyc(true);
                try {
                  const uploaded = await pickAndUploadImage({
                    folder: 'roamverly/kyc',
                    appMode,
                  });
                  if (uploaded) {
                    updateProfile({
                      kycVerification: {
                        idType: kycIdType,
                        idNumberMasked: masked,
                        documentFileName: uploaded.fileName,
                        documentUrl: uploaded.url,
                        selfieVerified: true,
                        status: 'verified',
                        verifiedAt: new Date().toISOString(),
                      },
                    });
                    setEditingKyc(false);
                    setNotice('Identity proof number and photo updated.');
                  } else if (currentUser?.kycVerification?.documentUrl) {
                    updateProfile({
                      kycVerification: {
                        ...currentUser.kycVerification,
                        idType: kycIdType,
                        idNumberMasked: masked,
                      },
                    });
                    setEditingKyc(false);
                    setNotice('Identity proof details updated.');
                  }
                } catch (err) {
                  showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to upload ID.', 'danger');
                } finally {
                  setUploadingKyc(false);
                }
              }}
            />
          </Card>
        ) : null}

        <Card style={{ gap: 8 }}>
          <View style={styles.profileRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardHeading}>Pro Guest Loyalty Rewards</Text>
              <Text style={styles.supportText}>
                Book any property {PRO_GUEST_REQUIRED_BOOKINGS} times to earn Pro Guest status and
                unlock {PRO_GUEST_DISCOUNT_PCT}% off every stay at that residence.
              </Text>
            </View>
            <Badge
              label={`${proGuestApartments.length} Unlocked`}
              bg={BrandColors.warmGoldSoft}
              fg={BrandColors.warmGoldDark}
            />
          </View>
          {proGuestApartments.length > 0 ? (
            proGuestApartments.map((apt) => {
              const count = getPropertyBookingCountForGuest(
                bookings,
                currentUser?.id,
                currentUser?.email,
                apt.id
              );
              return (
                <TouchableOpacity
                  key={apt.id}
                  onPress={() =>
                    router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } })
                  }
                  style={styles.menuRow}
                >
                  <Ionicons name="sparkles" size={18} color={BrandColors.warmGoldDark} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.menuText}>{apt.title}</Text>
                    <Text style={styles.supportText}>
                      {count} stays • PRO GUEST {PRO_GUEST_DISCOUNT_PCT}% OFF active
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={SemanticColors.textMuted} />
                </TouchableOpacity>
              );
            })
          ) : null}
        </Card>

        <Card style={styles.hostCtaCard}>
          <Text style={styles.hostCtaTitle}>
            {isAlsoHost ? 'Switch to Owner Workspace' : 'List Your Place (Become an Owner)'}
          </Text>
          <Text style={styles.hostCtaSub}>
            {isAlsoHost
              ? 'Manage your listings, units, calendar rates, guest arrivals & Checkout+8h earnings.'
              : 'Apply with your same Guest account via our 5-step onboarding: place details, photos, pricing, Aadhaar/PAN KYC & payouts.'}
          </Text>
          {isAlsoHost ? (
            <View style={{ gap: 8 }}>
              <Button
                title="Open Owner Mode"
                variant="gold"
                icon="key-outline"
                onPress={() => {
                  switchRole('host');
                  router.replace('/(host)/dashboard');
                }}
              />
              <Button
                title="+ Add Another Place via Owner Wizard"
                variant="outline"
                size="sm"
                onPress={() => router.push('/(guest)/become-host')}
              />
            </View>
          ) : (
            <Button
              title="Start Owner Onboarding"
              variant="gold"
              icon="add-circle-outline"
              onPress={() => router.push('/(guest)/become-host')}
            />
          )}
        </Card>

        <Card style={styles.menuCard}>
          <TouchableOpacity onPress={() => router.push('/(guest)/saved')} style={styles.menuRow}>
            <Ionicons name="heart-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Saved Apartments ({savedIds.length})</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(guest)/bookings')} style={styles.menuRow}>
            <Ionicons name="calendar-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>My Trips & Bookings</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(guest)/payments')} style={styles.menuRow}>
            <Ionicons name="card-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Payment History & Receipts</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(guest)/reviews')} style={styles.menuRow}>
            <Ionicons name="star-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>
              My Reviews & Ratings ({myReviewCount}
              {pendingReviewCount > 0 ? ` • ${pendingReviewCount} pending` : ''})
            </Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
        </Card>

        <Card>
          <Text style={styles.cardHeading}>Notification Preferences</Text>
          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Push alerts (bookings & messages)</Text>
            <Switch
              value={currentUser?.pushOptIn ?? true}
              onValueChange={(val) => {
                updateProfile({ pushOptIn: val });
                if (val) {
                  void enableBackgroundPushNotifications();
                }
              }}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
          <Text style={styles.supportText}>
            Device Push Status: {pushPermissionStatus === 'granted' ? 'Active (works when app closed)' : 'Tap Enable in Notifications or toggle above'}
          </Text>
          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Opted-in stay offers</Text>
            <Switch
              value={currentUser?.marketingOptIn ?? true}
              onValueChange={(val) => updateProfile({ marketingOptIn: val })}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
        </Card>

        <SupportContactCard role="guest" compact />

        <Card>
          <Text style={styles.cardHeading}>Privacy &amp; Terms</Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/legal')} style={{ marginTop: 4 }}>
            <Text style={styles.linkText}>
              Open Privacy Policy, Terms &amp; Account Deletion Info
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowLegal((v) => !v)} style={{ marginTop: 6 }}>
            <Text style={styles.supportText}>
              {showLegal ? 'Hide Quick Summary' : 'Show Data Safety Summary'}
            </Text>
          </TouchableOpacity>
          {showLegal ? (
            <Text style={styles.legalBody}>
              Bistro &amp; Bed encrypts verification sessions, processes payments via Razorpay, and
              stores only necessary booking, chat, and notification data.
            </Text>
          ) : null}
        </Card>

        <Button
          title="Sign Out"
          variant="outline"
          icon="log-out-outline"
          onPress={() => {
            void confirmAction({
              title: 'Sign Out',
              message: 'Are you sure you want to sign out of Bistro & Bed?',
              confirmText: 'Sign Out',
              tone: 'danger',
              onConfirm: () => {
                logout();
                router.replace('/(auth)/welcome');
              },
            });
          }}
        />

        {deleteConfirm ? (
          <Card style={styles.deleteCard}>
            <Text style={styles.deleteTitle}>Permanently Delete Your Account?</Text>
            <Text style={styles.deleteSub}>
              This permanently removes or anonymizes your profile, KYC documents, saved stays,
              notifications, push tokens, and active sessions (statutory tax ledger records are
              retained in anonymized form).
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setDeleteConfirm(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Delete Forever"
                variant="danger"
                size="sm"
                onPress={async () => {
                  try {
                    await deleteAccountLive();
                    router.replace('/(auth)/welcome');
                  } catch {
                    showToast('Delete Failed', 'Unable to delete account right now.', 'danger');
                  }
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : (
          <Button
            title="Delete Account"
            variant="ghost"
            icon="trash-outline"
            onPress={() => setDeleteConfirm(true)}
          />
        )}
      </View>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { position: 'relative' },
  avatarImg: { width: 56, height: 56, borderRadius: 28 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: BrandColors.warmGold,
    borderWidth: 2,
    borderColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 18 },
  name: { ...Typography.h2, color: BrandColors.deepNavy },
  meta: { ...Typography.caption, color: SemanticColors.textSecondary, marginVertical: 3 },
  hostCtaCard: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy, gap: 8 },
  hostCtaTitle: { ...Typography.h2, color: BrandColors.white },
  hostCtaSub: { ...Typography.caption, color: '#CBD5E1', marginBottom: 4 },
  menuCard: { paddingVertical: 10 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  menuText: { ...Typography.bodySemi, color: BrandColors.deepNavy, flex: 1 },
  cardHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 8 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  prefLabel: { ...Typography.body, color: BrandColors.charcoal, flex: 1 },
  supportText: { ...Typography.caption, color: SemanticColors.textSecondary },
  linkText: { ...Typography.bodySemi, color: BrandColors.warmGoldDark },
  legalBody: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 8, lineHeight: 18 },
  deleteCard: { borderColor: SemanticColors.danger, backgroundColor: SemanticColors.dangerSoft },
  deleteTitle: { ...Typography.h3, color: SemanticColors.danger },
  deleteSub: { ...Typography.caption, color: BrandColors.charcoal, marginTop: 4 },
});

